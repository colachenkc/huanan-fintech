// 轉帳流程＋金流評分的整合測試（使用獨立的資料庫）
//   npm run test:transfer
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import path from "node:path";

const DB_FILE = path.join(process.cwd(), "data", "test-transfer.db");
const clean = () => [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`].forEach((f) => rmSync(f, { force: true }));
clean();
process.env.BANK_DB_PATH = DB_FILE;

// 固定在台北時間下午 2 點執行：金流評分有「深夜轉帳 +10」，否則半夜跑測試結果會不同
{
  const RealDate = Date;
  const realNow = RealDate.now;
  const t = new RealDate(realNow() + 8 * 3600e3);
  const offset = RealDate.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate(), 14 - 8) - realNow();
  class FixedDate extends RealDate {
    constructor(...args: ConstructorParameters<typeof Date> | []) {
      if (args.length) super(...(args as ConstructorParameters<typeof Date>));
      else super(realNow() + offset);
    }
    static now() {
      return realNow() + offset;
    }
  }
  globalThis.Date = FixedDate as DateConstructor;
}

const { db } = await import("../src/server/db");
const { createTransfer, confirmTransfer } = await import("../src/server/transfer/engine");
const { getCase, listWatching, reviewCase } = await import("../src/server/admin");
const { CARE_QUESTIONS } = await import("../src/server/fraud/care");
const { setTrustCheck } = await import("../src/server/settings");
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
const HAO = "99830246813579";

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

// ── 新收款人信任確認（ming、hao 非約定單筆額度 5 萬 → 預設 50% = 2.5 萬以上觸發；非約定每日上限 10 萬，所以分兩位客戶測）──
type RiskDetail = { level: string; score: number; factors: { key: string; points: number }[]; care?: { question: string; answer: string }[] };
const finalRisk = (guardResults: string) => risk(guardResults)[1] as unknown as RiskDetail;
const factor = (d: RiskDetail, key: string) => d.factors.find((f) => f.key === key)?.points;

await check("信任確認：轉給新帳戶 3 萬（達額度 50%）→ 第一題問「和收款人熟嗎」", async () => {
  const u = user("ming");
  const r = await createTransfer(u, { fromAccount: MING, toBank: "807", toAccount: "36925814700011", toName: "", amount: 30_000, memo: "" });
  assert.ok(r.ok);
  assert.equal(askedQuestions(r.transfer.guard_results)[0], "trust");
  // 2.4 萬沒達門檻 → 不問
  const small = await createTransfer(u, { fromAccount: MING, toBank: "807", toAccount: "36925814700012", toName: "", amount: 24_000, memo: "" });
  assert.ok(small.ok && !askedQuestions(small.transfer.guard_results).includes("trust"));
});

await check("信任確認：回答不熟 → 必須上傳或略過；略過 +25", async () => {
  const u = user("ming");
  const r = await createTransfer(u, { fromAccount: MING, toBank: "807", toAccount: "36925814700021", toName: "", amount: 30_000, memo: "" });
  assert.ok(r.ok);
  const answers = Object.fromEntries(askedQuestions(r.transfer.guard_results).map((q) => [q, q === "trust" ? "online" : CARE_QUESTIONS[q].options.find((o) => o.points === 0)!.id]));
  const noEvidence = await confirmTransfer(u, r.transfer.id, r.transfer.otp_code!, answers);
  assert.ok(!noEvidence.ok && noEvidence.error.includes("截圖"));
  const c = await confirmTransfer(u, r.transfer.id, r.transfer.otp_code!, answers, "skipped");
  assert.ok(c.ok);
  const d = finalRisk(c.transfer.guard_results);
  assert.equal(factor(d, "care_trust"), 10);
  assert.equal(factor(d, "care_evidence"), 25);
  assert.ok(d.care!.some((a) => a.answer.includes("略過")));
});

await check("信任確認：上傳的對話被判為高風險 → +40，暫停", async () => {
  const u = user("hao");
  const r = await createTransfer(u, { fromAccount: HAO, toBank: "807", toAccount: "36925814700031", toName: "", amount: 30_000, memo: "" });
  assert.ok(r.ok);
  // 模擬客戶在驗證碼頁上傳截圖、小燈判讀為高風險（不呼叫 LLM）
  db()
    .prepare("INSERT INTO chat_analyses (id, user_id, transfer_id, source, input_text, result, engine, created_at) VALUES (?, ?, ?, 'image', '', ?, 'test', ?)")
    .run("ca_test", u.id, r.transfer.id, JSON.stringify({ riskLevel: "high", scamType: "假投資", accounts: [] }), new Date().toISOString());
  const answers = Object.fromEntries(askedQuestions(r.transfer.guard_results).map((q) => [q, q === "trust" ? "unknown" : CARE_QUESTIONS[q].options.find((o) => o.points === 0)!.id]));
  const c = await confirmTransfer(u, r.transfer.id, r.transfer.otp_code!, answers, "uploaded");
  assert.ok(c.ok);
  const d = finalRisk(c.transfer.guard_results);
  assert.equal(factor(d, "care_evidence"), 40);
  assert.equal(c.transfer.status, "held");
});

await check("信任確認：後台把門檻調到 100% 或關閉 → 3 萬不再觸發", async () => {
  const u = user("hao");
  const staffId = (db().prepare("SELECT id FROM staff LIMIT 1").get() as { id: string }).id;
  for (const s of [{ enabled: true, percent: 100 }, { enabled: false, percent: 50 }]) {
    setTrustCheck(s, staffId);
    const r = await createTransfer(u, { fromAccount: HAO, toBank: "807", toAccount: "36925814700041", toName: "", amount: 30_000, memo: "" });
    assert.ok(r.ok && !askedQuestions(r.transfer.guard_results).includes("trust"));
  }
  setTrustCheck({ enabled: true, percent: 50 }, staffId);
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
