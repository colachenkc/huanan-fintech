// 轉帳引擎：建立 → OTP 驗證 → 執行 guards → 依決策扣款 / 暫停 / 拒絕
import { OWN_BANK, bankName } from "../../lib/banks";
import type { SessionUser } from "../auth";
import { db, newId, tx } from "../db";
import { getAccount, type Payee, type Transfer } from "../queries";
import { needsEvidence } from "../fraud/care";
import { GUARDS } from "./guards";
import type { Decision, GuardResult, TransferContext, TransferDraft } from "./types";

const OTP_TTL_MS = 5 * 60_000;
const RANK: Record<Decision, number> = { allow: 0, challenge: 1, hold: 2, block: 3 };

export type EngineResult =
  | { ok: true; transfer: Transfer }
  | { ok: false; error: string; results?: GuardResult[] };

function buildContext(user: SessionUser, draft: TransferDraft, stage: TransferContext["stage"], transferId?: string): TransferContext | string {
  const from = getAccount(draft.fromAccount);
  if (!from || from.user_id !== user.id) return "轉出帳戶不存在";
  const payee =
    (db()
      .prepare("SELECT * FROM payees WHERE user_id = ? AND bank_code = ? AND account_no = ?")
      .get(user.id, draft.toBank, draft.toAccount) as unknown as Payee | undefined) ?? null;
  const designated = Boolean(payee?.designated);

  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const sum = (since: string, onlyNonDesignated: boolean) =>
    (
      db()
        .prepare(
          `SELECT COALESCE(SUM(amount), 0) AS s FROM transfers
           WHERE user_id = ? AND status IN ('completed', 'held') AND created_at >= ? ${onlyNonDesignated ? "AND designated = 0" : ""}`,
        )
        .get(user.id, since) as { s: number }
    ).s;

  return {
    stage,
    now,
    transferId,
    user,
    from,
    draft,
    payee,
    designated,
    usage: { nonDesignatedToday: sum(dayStart, true), nonDesignatedMonth: sum(monthStart, true), today: sum(dayStart, false) },
  };
}

export async function runGuards(ctx: TransferContext) {
  const results: GuardResult[] = [];
  for (const g of GUARDS) {
    if (g.stages && !g.stages.includes(ctx.stage)) continue;
    const r = await g.check(ctx);
    results.push(r);
    if (r.decision === "block") break; // 被擋下就不用再跑後面的
  }
  const decision = results.reduce<Decision>((d, r) => (RANK[r.decision] > RANK[d] ? r.decision : d), "allow");
  return { decision, results };
}

/** 第一步：使用者填好資料按「下一步」→ 預檢並發送 OTP */
export async function createTransfer(user: SessionUser, input: TransferDraft): Promise<EngineResult> {
  const draft = { ...input, toAccount: input.toAccount.replace(/\D/g, ""), memo: input.memo.trim() };
  if (draft.toBank === OWN_BANK.code) {
    // 同行帳戶可帶出戶名（實務上會遮罩部分字元）
    const holder = db()
      .prepare("SELECT u.name FROM accounts a JOIN users u ON u.id = a.user_id WHERE a.account_no = ?")
      .get(draft.toAccount) as { name: string } | undefined;
    if (holder) draft.toName = holder.name;
  }
  const ctx = buildContext(user, draft, "preview");
  if (typeof ctx === "string") return { ok: false, error: ctx };
  draft.toName = draft.toName.trim() || ctx.payee?.name || "（未提供戶名）";
  const { decision, results } = await runGuards(ctx);
  if (decision === "block") {
    const blocker = results.find((r) => r.decision === "block")!;
    // 安全性阻擋（例如警示帳戶）要留紀錄給後台；單純輸入錯誤則不建立紀錄
    if (SECURITY_GUARDS.has(blocker.guard)) {
      const id = insertTransfer(user, draft, ctx.designated, results, { status: "rejected", reason: blocker.reason ?? null });
      return { ok: true, transfer: getTransferRow(id)! };
    }
    return { ok: false, error: blocker.reason ?? "交易無法進行", results };
  }

  const otp = String(Math.floor(100000 + Math.random() * 900000));
  const id = insertTransfer(user, draft, ctx.designated, results, { status: "pending_otp", otp });
  return { ok: true, transfer: getTransferRow(id)! };
}

/** 被這些 guard 擋下時會留下交易紀錄（後台可見） */
const SECURITY_GUARDS = new Set(["watchlist"]);

function insertTransfer(
  user: SessionUser,
  draft: TransferDraft,
  designated: boolean,
  results: GuardResult[],
  opts: { status: "pending_otp"; otp: string } | { status: "rejected"; reason: string | null },
) {
  const id = newId("tf");
  db()
    .prepare(
      `INSERT INTO transfers (id, user_id, from_account, to_bank, to_account, to_name, amount, memo, designated, status, status_reason, otp_code, otp_expires_at, guard_results, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      user.id,
      draft.fromAccount,
      draft.toBank,
      draft.toAccount,
      draft.toName,
      draft.amount,
      draft.memo,
      designated ? 1 : 0,
      opts.status,
      opts.status === "rejected" ? opts.reason : null,
      opts.status === "pending_otp" ? opts.otp : null,
      opts.status === "pending_otp" ? new Date(Date.now() + OTP_TTL_MS).toISOString() : null,
      JSON.stringify(results),
      new Date().toISOString(),
    );
  return id;
}

/** 第二步：輸入 OTP → 再跑一次 guards → 執行 */
export async function confirmTransfer(
  user: SessionUser,
  transferId: string,
  otp: string,
  careAnswers: Record<string, string> = {},
  evidence?: "uploaded" | "skipped",
): Promise<EngineResult> {
  const t = getTransferRow(transferId);
  if (!t || t.user_id !== user.id) return { ok: false, error: "找不到交易" };
  if (t.status !== "pending_otp") return { ok: false, error: "此交易已處理" };
  if (!t.otp_expires_at || Date.parse(t.otp_expires_at) < Date.now()) {
    setStatus(t.id, "cancelled", "驗證碼逾時");
    return { ok: false, error: "驗證碼已逾時，請重新操作" };
  }
  if (otp.trim() !== t.otp_code) return { ok: false, error: "驗證碼錯誤" };

  // 預檢時若有出關懷提問，必須全部回答才能送出
  const asked =
    ((JSON.parse(t.guard_results) as GuardResult[]).findLast((g) => g.guard === "risk")?.detail?.careQuestions as string[] | undefined) ?? [];
  if (asked.some((q) => !careAnswers[q])) return { ok: false, error: "請先回答小燈的問題" };
  // 回答「和收款人不熟」時，要上傳對話截圖或選擇略過
  if (needsEvidence(careAnswers, asked) && !evidence) return { ok: false, error: "請上傳和收款人的對話截圖，或選擇略過" };

  const draft: TransferDraft = {
    fromAccount: t.from_account,
    toBank: t.to_bank,
    toAccount: t.to_account,
    toName: t.to_name,
    amount: t.amount,
    memo: t.memo,
  };
  const ctx = buildContext(user, draft, "confirm", t.id);
  if (typeof ctx === "string") return { ok: false, error: ctx };
  if (asked.length) ctx.care = { answers: careAnswers, asked, evidence };
  const { decision, results } = await runGuards(ctx);
  const all = [...(JSON.parse(t.guard_results) as GuardResult[]), ...results];
  db().prepare("UPDATE transfers SET guard_results = ?, otp_code = NULL WHERE id = ?").run(JSON.stringify(all), t.id);

  const reason = results.find((r) => r.decision === decision)?.reason ?? null;
  switch (decision) {
    case "block":
      setStatus(t.id, "rejected", reason ?? "交易被拒絕");
      break;
    case "hold":
    case "challenge": // 目前沒有 guard 回傳 challenge（關懷提問在驗證碼頁就問完了），保守起見當作 hold
      setStatus(t.id, "held", reason ?? "交易需由銀行人工確認");
      break;
    case "allow":
      settle(t.id);
      break;
  }
  return { ok: true, transfer: getTransferRow(t.id)! };
}

export function cancelTransfer(user: SessionUser, transferId: string) {
  const t = getTransferRow(transferId);
  if (t && t.user_id === user.id && t.status === "pending_otp") setStatus(t.id, "cancelled", "使用者取消");
}

/** 客戶自行取消審核中的交易（例如分享對話後發現是詐騙）。款項本來就還沒扣，直接改狀態即可。 */
export function cancelHeldTransfer(user: SessionUser, transferId: string): boolean {
  const t = getTransferRow(transferId);
  if (!t || t.user_id !== user.id || t.status !== "held") return false;
  setStatus(t.id, "cancelled", "客戶自行取消");
  return true;
}

/** 實際扣款入帳（同行轉帳會同時入帳到對方帳戶）。也供之後銀行後台「放行 held 交易」使用。 */
export function settle(transferId: string) {
  tx(() => {
    const t = getTransferRow(transferId)!;
    const from = getAccount(t.from_account)!;
    if (from.balance < t.amount) {
      setStatus(t.id, "rejected", "餘額不足");
      return;
    }
    const now = new Date().toISOString();
    const insTx = db().prepare(
      `INSERT INTO transactions (id, account_no, direction, amount, balance_after, category, counterparty_bank, counterparty_account, counterparty_name, memo, transfer_id, created_at)
       VALUES (?, ?, ?, ?, ?, 'transfer', ?, ?, ?, ?, ?, ?)`,
    );
    const fromAfter = from.balance - t.amount;
    db().prepare("UPDATE accounts SET balance = ? WHERE account_no = ?").run(fromAfter, from.account_no);
    insTx.run(newId("tx"), from.account_no, "debit", t.amount, fromAfter, t.to_bank, t.to_account, t.to_name, t.memo, t.id, now);

    if (t.to_bank === OWN_BANK.code) {
      const to = getAccount(t.to_account);
      if (to) {
        const toAfter = to.balance + t.amount;
        const sender = db().prepare("SELECT name FROM users WHERE id = ?").get(t.user_id) as { name: string };
        db().prepare("UPDATE accounts SET balance = ? WHERE account_no = ?").run(toAfter, to.account_no);
        insTx.run(newId("tx"), to.account_no, "credit", t.amount, toAfter, OWN_BANK.code, from.account_no, sender.name, t.memo, t.id, now);
      }
    }
    db().prepare("UPDATE transfers SET status = 'completed', status_reason = NULL, completed_at = ? WHERE id = ?").run(now, t.id);
  });
}

function setStatus(id: string, status: Transfer["status"], reason: string | null) {
  db().prepare("UPDATE transfers SET status = ?, status_reason = ?, otp_code = NULL WHERE id = ?").run(status, reason, id);
}

function getTransferRow(id: string) {
  return db().prepare("SELECT * FROM transfers WHERE id = ?").get(id) as Transfer | undefined;
}

export function describeTarget(t: Pick<Transfer, "to_bank" | "to_account" | "to_name">) {
  return `${bankName(t.to_bank)}（${t.to_bank}）${t.to_account} ${t.to_name}`;
}
