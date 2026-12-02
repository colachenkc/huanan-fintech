// 銀行後台：案件查詢與審核
import { db, newId, tx } from "./db";
import type { Account, Transfer, Txn } from "./queries";
import type { Staff } from "./staff-auth";
import { chatsForTransfer } from "./fraud/chat-store";
import { settle } from "./transfer/engine";
import type { GuardResult } from "./transfer/types";

export type ReviewAction = "release" | "reject" | "confirm_fraud";

export interface CaseRow extends Transfer {
  user_name: string;
  user_age: number;
  review_action: ReviewAction | null;
  reviewer_name: string | null;
  reviewed_at: string | null;
}

const CASE_SELECT = `
  SELECT t.*, u.name AS user_name, u.age AS user_age,
         r.action AS review_action, s.name AS reviewer_name, r.created_at AS reviewed_at
  FROM transfers t
  JOIN users u ON u.id = t.user_id
  LEFT JOIN reviews r ON r.transfer_id = t.id
  LEFT JOIN staff s ON s.id = r.staff_id`;

/** 審核案件 = 曾被暫停（held）的轉帳，含已審核的 */
export function listCases(filter: "pending" | "reviewed" | "all") {
  // 客戶分享對話後自行取消的，也算處理完畢
  const done = "(r.id IS NOT NULL OR (t.status = 'cancelled' AND t.status_reason = '客戶自行取消'))";
  const where = filter === "pending" ? "t.status = 'held'" : filter === "reviewed" ? done : `(t.status = 'held' OR ${done})`;
  return db().prepare(`${CASE_SELECT} WHERE ${where} ORDER BY t.created_at DESC`).all() as unknown as CaseRow[];
}

/** 被擋下的交易（警示帳戶、限額等），供後台觀察 */
export function listBlocked(limit = 30) {
  return db()
    .prepare(`${CASE_SELECT} WHERE t.status = 'rejected' AND r.id IS NULL ORDER BY t.created_at DESC LIMIT ?`)
    .all(limit) as unknown as CaseRow[];
}

/** 中風險觀察名單：金流評分為中風險、已放行的轉帳（近 7 天） */
export function listWatching(limit = 20) {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const rows = db()
    .prepare(`${CASE_SELECT} WHERE t.status = 'completed' AND t.created_at >= ? AND t.guard_results LIKE '%"guard":"risk"%' ORDER BY t.created_at DESC`)
    .all(since) as unknown as CaseRow[];
  return rows
    .map((r) => {
      const risk = (JSON.parse(r.guard_results) as GuardResult[]).findLast((g) => g.guard === "risk")?.detail as
        | { score: number; level: string; factors: { label: string; points: number }[] }
        | undefined;
      return { ...r, risk };
    })
    .filter((r) => r.risk?.level === "medium")
    .slice(0, limit);
}

export function getCase(id: string) {
  const c = db().prepare(`${CASE_SELECT} WHERE t.id = ?`).get(id) as unknown as CaseRow | undefined;
  if (!c) return null;
  const customer = db().prepare("SELECT id, name, age, phone, persona FROM users WHERE id = ?").get(c.user_id) as {
    id: string;
    name: string;
    age: number;
    phone: string;
    persona: string;
  };
  const account = db().prepare("SELECT * FROM accounts WHERE account_no = ?").get(c.from_account) as unknown as Account;
  const recent = db()
    .prepare("SELECT * FROM transactions WHERE account_no = ? ORDER BY created_at DESC LIMIT 15")
    .all(c.from_account) as unknown as Txn[];
  const payeeHistory = db()
    .prepare(
      `SELECT COUNT(*) AS n, COALESCE(SUM(amount), 0) AS total, MIN(created_at) AS first FROM transactions
       WHERE account_no = ? AND direction = 'debit' AND counterparty_bank = ? AND counterparty_account = ? AND (transfer_id IS NULL OR transfer_id != ?)`,
    )
    .get(c.from_account, c.to_bank, c.to_account, c.id) as { n: number; total: number; first: string | null };
  const stats = db()
    .prepare(
      `SELECT COALESCE(MAX(amount), 0) AS maxDebit, COALESCE(AVG(amount), 0) AS avgDebit, COUNT(*) AS n
       FROM transactions WHERE account_no = ? AND direction = 'debit' AND category = 'transfer' AND (transfer_id IS NULL OR transfer_id != ?)`,
    )
    .get(c.from_account, c.id) as { maxDebit: number; avgDebit: number; n: number };
  const designatedPayee = db()
    .prepare("SELECT name, nickname, designated FROM payees WHERE user_id = ? AND bank_code = ? AND account_no = ?")
    .get(c.user_id, c.to_bank, c.to_account) as { name: string; nickname: string | null; designated: number } | undefined;
  const watch = db()
    .prepare("SELECT reason, source, created_at FROM watchlist WHERE bank_code = ? AND account_no = ?")
    .get(c.to_bank, c.to_account) as { reason: string; source: string; created_at: string } | undefined;
  // 同一個收款帳戶有沒有其他客戶也在轉（人頭帳戶訊號）
  const otherSenders = db()
    .prepare(
      `SELECT COUNT(DISTINCT user_id) AS n FROM transfers WHERE to_bank = ? AND to_account = ? AND user_id != ? AND status != 'cancelled'`,
    )
    .get(c.to_bank, c.to_account, c.user_id) as { n: number };
  const review = db()
    .prepare("SELECT r.*, s.name AS staff_name FROM reviews r JOIN staff s ON s.id = r.staff_id WHERE r.transfer_id = ?")
    .get(c.id) as { action: ReviewAction; note: string; created_at: string; staff_name: string } | undefined;
  const chats = chatsForTransfer(c);

  return {
    c,
    customer,
    account,
    recent,
    payeeHistory,
    stats,
    designatedPayee: designatedPayee ?? null,
    watch: watch ?? null,
    otherSenders: otherSenders.n,
    review: review ?? null,
    guards: JSON.parse(c.guard_results) as GuardResult[],
    chats,
  };
}

export function reviewCase(staff: Staff, transferId: string, action: ReviewAction, note: string): string | null {
  const t = db().prepare("SELECT * FROM transfers WHERE id = ?").get(transferId) as unknown as Transfer | undefined;
  if (!t) return "找不到案件";
  if (t.status !== "held") return "此案件已處理";
  const now = new Date().toISOString();

  tx(() => {
    db()
      .prepare("INSERT INTO reviews (id, transfer_id, staff_id, action, note, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(newId("rv"), t.id, staff.id, action, note, now);
    if (action === "reject" || action === "confirm_fraud") {
      const reason =
        action === "confirm_fraud"
          ? "經銀行確認此筆交易疑似詐騙，已取消轉帳，款項未扣款。專員將與您聯繫，如有疑問請撥打 165 反詐騙專線。"
          : `經銀行審核未予放行${note ? `：${note}` : ""}，款項未扣款。`;
      db().prepare("UPDATE transfers SET status = 'rejected', status_reason = ? WHERE id = ?").run(reason, t.id);
    }
    if (action === "confirm_fraud") {
      db()
        .prepare(
          `INSERT INTO watchlist (bank_code, account_no, reason, source, created_by, created_at) VALUES (?, ?, ?, 'review', ?, ?)
           ON CONFLICT(bank_code, account_no) DO NOTHING`,
        )
        .run(t.to_bank, t.to_account, `審核確認詐騙（案件 ${t.id}）${note ? `：${note}` : ""}`, staff.id, now);
    }
  });
  if (action === "release") settle(t.id); // settle 自己有 transaction，且會再檢查餘額
  return null;
}

export function dashboardStats() {
  const dayStart = new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
  const q = (sql: string, ...p: string[]) => db().prepare(sql).get(...p) as { n: number; amt: number };
  return {
    pending: q("SELECT COUNT(*) AS n, COALESCE(SUM(amount),0) AS amt FROM transfers WHERE status = 'held'"),
    todayTransfers: q("SELECT COUNT(*) AS n, COALESCE(SUM(amount),0) AS amt FROM transfers WHERE status = 'completed' AND created_at >= ?", dayStart),
    todayBlocked: q("SELECT COUNT(*) AS n, COALESCE(SUM(amount),0) AS amt FROM transfers WHERE status = 'rejected' AND created_at >= ?", dayStart),
    fraudConfirmed: q("SELECT COUNT(*) AS n, COALESCE(SUM(t.amount),0) AS amt FROM reviews r JOIN transfers t ON t.id = r.transfer_id WHERE r.action = 'confirm_fraud'"),
  };
}

export function listWatchlist() {
  return db()
    .prepare("SELECT w.*, s.name AS staff_name FROM watchlist w LEFT JOIN staff s ON s.id = w.created_by ORDER BY w.created_at DESC")
    .all() as unknown as { bank_code: string; account_no: string; reason: string; source: string; staff_name: string | null; created_at: string }[];
}

export function addWatchlist(staff: Staff, bank: string, account: string, reason: string) {
  db()
    .prepare(
      `INSERT INTO watchlist (bank_code, account_no, reason, source, created_by, created_at) VALUES (?, ?, ?, 'manual', ?, ?)
       ON CONFLICT(bank_code, account_no) DO UPDATE SET reason = excluded.reason`,
    )
    .run(bank, account, reason, staff.id, new Date().toISOString());
}

export function removeWatchlist(bank: string, account: string) {
  db().prepare("DELETE FROM watchlist WHERE bank_code = ? AND account_no = ?").run(bank, account);
}
