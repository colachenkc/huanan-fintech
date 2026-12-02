// 轉帳流程＋金流評分的整合測試（使用獨立的資料庫）
//   npm run test:transfer
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import path from "node:path";

const DB_FILE = path.join(process.cwd(), "data", "test-transfer.db");
const clean = () => [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`].forEach((f) => rmSync(f, { force: true }));
clean();
process.env.BANK_DB_PATH = DB_FILE;

const { db } = await import("../src/server/db");
const { createTransfer, confirmTransfer } = await import("../src/server/transfer/engine");
const { getCase, listWatching, reviewCase } = await import("../src/server/admin");
const { CARE_QUESTIONS } = await import("../src/server/fraud/care");
type GuardResult = import("../src/server/transfer/types").GuardResult;

const user = (username: string) => db().prepare("SELECT id, username, name, age, phone FROM users WHERE username = ?").get(username) as never as {
  id: string; username: string; name: string; age: number; phone: string;
};
const balance = (acct: string) => (db().prepare("SELECT balance FROM accounts WHERE account_no = ?").get(acct) as { balance: number }).balance;
const risk = (guardResults: string) =>
  (JSON.parse(guardResults) as GuardResult[]).filter((g) => g.guard === "risk").map((g) => g.detail as { stage: string; level: string; score: number });

let passed = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
}

/** 預檢出的關懷提問題目 */
const askedQuestions = (guardResults: string) =>
  ((JSON.parse(guardResults) as GuardResult[]).findLast((g) => g.guard === "risk")?.detail?.careQuestions as string[] | undefined) ?? [];

/**
 * 轉帳並通過 OTP。care 為關懷提問的回答；沒指定的題目選「0 分」的選項（例如「沒有」「給家人或朋友」）
 */
async function transfer(username: string, from: string, toBank: string, toAccount: string, amount: number, memo = "", care: Record<string, string> = {}) {
  const u = user(username);
  const r = await createTransfer(u, { fromAccount: from, toBank, toAccount, toName: "", amount, memo });
  assert.ok(r.ok, !r.ok ? r.error : "");
  if (r.transfer.status !== "pending_otp") return r.transfer;
  const answers = Object.fromEntries(
    askedQuestions(r.transfer.guard_results).map((q) => [q, care[q] ?? CARE_QUESTIONS[q].options.find((o) => o.points === 0)?.id ?? CARE_QUESTIONS[q].options[0].id]),
  );
  const c = await confirmTransfer(u, r.transfer.id, r.transfer.otp_code!, answers);
  assert.ok(c.ok);
  return c.transfer;
}

const MEI = "99810234567801";
const MING = "99820876543210";

await check("長輩首次轉 3 萬給陌生帳戶 → 高風險暫停、不扣款", async () => {
  const before = balance(MEI);
  const t = await transfer("mei", MEI, "822", "66881234560001", 30_000);
  assert.equal(t.status, "held");
  const r = risk(t.guard_results);
  assert.deepEqual(r.map((x) => x.stage), ["preview", "confirm"]);
  assert.equal(r[1].level, "high");
  assert.equal(balance(MEI), before);
  const c = getCase(t.id)!;
  assert.ok(c.guards.some((g) => g.guard === "risk" && g.decision === "hold"));
});

await check("長輩轉 1 萬給新帳戶 → 中風險，放行但列入觀察名單", async () => {
  const before = balance(MEI);
  const t = await transfer("mei", MEI, "005", "85285285285200", 10_000);
  assert.equal(t.status, "completed");
  assert.equal(risk(t.guard_results)[1].level, "medium");
  assert.equal(balance(MEI), before - 10_000);
  assert.ok(listWatching().some((w) => w.id === t.id));
});

await check("關懷提問：中風險但客戶回答「有人在電話上教我操作」→ 升級為高風險暫停", async () => {
  const before = balance(MEI);
  const u = user("mei");
  const r = await createTransfer(u, { fromAccount: MEI, toBank: "008", toAccount: "74174174174100", toName: "", amount: 10_000, memo: "" });
  assert.ok(r.ok);
  assert.deepEqual(askedQuestions(r.transfer.guard_results), ["purpose", "guided", "relation"]);
  // 沒回答不能送出
  const noAnswer = await confirmTransfer(u, r.transfer.id, r.transfer.otp_code!, {});
  assert.ok(!noAnswer.ok && noAnswer.error.includes("小燈"));
  const c = await confirmTransfer(u, r.transfer.id, r.transfer.otp_code!, { purpose: "invest", guided: "yes", relation: "online" });
  assert.ok(c.ok);
  assert.equal(c.transfer.status, "held");
  assert.ok(c.transfer.status_reason!.includes("依您剛才的回答"));
  const final = risk(c.transfer.guard_results)[1] as unknown as { level: string; score: number; scoreBeforeCare: number };
  assert.equal(final.level, "high");
  assert.ok(final.score > final.scoreBeforeCare);
  assert.equal(balance(MEI), before);
});

await check("關懷提問：回答「見過面」等正常情況 → 維持中風險放行", async () => {
  const t = await transfer("mei", MEI, "008", "74174174174122", 10_000, "", { purpose: "family", guided: "no", relation: "met" });
  assert.equal(t.status, "completed");
  assert.equal(risk(t.guard_results)[1].level, "medium");
});

await check("轉給女兒（約定帳戶）→ 低風險，不在觀察名單", async () => {
  const t = await transfer("mei", MEI, "012", "51234567890123", 5_000);
  assert.equal(t.status, "completed");
  assert.equal(risk(t.guard_results)[1].level, "low");
  assert.ok(!listWatching().some((w) => w.id === t.id));
});

await check("社會新鮮人買二手車 8 千給新帳戶 → 低風險放行", async () => {
  const t = await transfer("ming", MING, "004", "12312312312300", 8_000);
  assert.equal(t.status, "completed");
  assert.equal(risk(t.guard_results)[1].level, "low");
});

await check("附言「投資」＋金額暴增＋過半餘額 → 高風險暫停", async () => {
  const t = await transfer("ming", MING, "013", "25801470360099", 45_000, "投資");
  assert.equal(t.status, "held");
  assert.ok(risk(t.guard_results)[1].score >= 60);
});

await check("後台放行暫停的交易 → 扣款", async () => {
  const held = db().prepare("SELECT id, amount, from_account FROM transfers WHERE status = 'held' AND user_id = ?").get(user("ming").id) as {
    id: string; amount: number; from_account: string;
  };
  const before = balance(held.from_account);
  const staff = db().prepare("SELECT * FROM staff LIMIT 1").get() as never;
  assert.equal(reviewCase(staff, held.id, "release", "已電話確認"), null);
  assert.equal(balance(held.from_account), before - held.amount);
});

await check("帳本一致：每個帳戶最後一筆明細的餘額 = 帳戶餘額", () => {
  const rows = db()
    .prepare(
      `SELECT a.account_no, a.balance, (SELECT balance_after FROM transactions t WHERE t.account_no = a.account_no ORDER BY created_at DESC, rowid DESC LIMIT 1) AS last
       FROM accounts a`,
    )
    .all() as { account_no: string; balance: number; last: number }[];
  for (const r of rows) assert.equal(r.last, r.balance, r.account_no);
});

clean();
console.log(`\n全部通過（${passed} 項）`);
