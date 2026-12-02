// 金流評分器的測試
//  1. 回測：把 4 位客戶 6 個月的歷史轉帳（全部是正常交易）逐筆重新評分，只用當時以前的資料 → 量誤判率
//  2. 情境：詐騙與正常情境各一組，看分數與等級是否符合預期
//   npm run eval:txn
import { rmSync } from "node:fs";
import path from "node:path";

const DB_FILE = path.join(process.cwd(), "data", "eval-txn.db");
for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) rmSync(f, { force: true });
process.env.BANK_DB_PATH = DB_FILE;

const { db } = await import("../src/server/db");
const { scoreTransfer, RISK_CONFIG } = await import("../src/server/fraud/txn-risk");
type Level = "low" | "medium" | "high";

const users = db().prepare("SELECT u.id, u.username, u.name, u.age, a.account_no FROM users u JOIN accounts a ON a.user_id = u.id").all() as unknown as {
  id: string;
  username: string;
  name: string;
  age: number;
  account_no: string;
}[];
const U = Object.fromEntries(users.map((u) => [u.username, u]));
const payeeOf = (userId: string, bank: string, acct: string) =>
  db().prepare("SELECT designated, created_at FROM payees WHERE user_id = ? AND bank_code = ? AND account_no = ?").get(userId, bank, acct) as
    | { designated: number; created_at: string }
    | undefined;

// ───────── 1. 回測 ─────────
const WARMUP_DAYS = 30; // 前 30 天還沒有足夠的歷史，不列入
const backtest: { user: string; date: string; amount: number; to: string; score: number; level: Level; factors: string }[] = [];
for (const u of users) {
  const txns = db()
    .prepare(
      `SELECT amount, balance_after, counterparty_bank AS bank, counterparty_account AS acct, counterparty_name AS name, memo, created_at
       FROM transactions WHERE account_no = ? AND direction = 'debit' AND category = 'transfer' ORDER BY created_at`,
    )
    .all(u.account_no) as unknown as { amount: number; balance_after: number; bank: string; acct: string; name: string; memo: string; created_at: string }[];
  const first = db().prepare("SELECT MIN(created_at) AS t FROM transactions WHERE account_no = ?").get(u.account_no) as { t: string };
  const start = Date.parse(first.t) + WARMUP_DAYS * 86_400_000;
  for (const t of txns) {
    if (Date.parse(t.created_at) < start) continue;
    const p = payeeOf(u.id, t.bank, t.acct);
    const r = scoreTransfer({
      userId: u.id,
      age: u.age,
      balance: t.balance_after + t.amount,
      toBank: t.bank,
      toAccount: t.acct,
      amount: t.amount,
      memo: t.memo,
      designated: Boolean(p?.designated),
      payeeCreatedAt: p?.created_at ?? null,
      asOf: new Date(t.created_at),
    });
    backtest.push({
      user: u.name,
      date: t.created_at.slice(0, 10),
      amount: t.amount,
      to: t.name,
      score: r.score,
      level: r.level,
      factors: r.factors.map((f) => `${f.label}(${f.points > 0 ? "+" : ""}${f.points})`).join("；"),
    });
  }
}

// ───────── 2. 情境 ─────────
interface Scenario {
  id: string;
  label: "scam" | "normal";
  expect: Level | "medium+";
  user: string;
  toBank: string;
  toAccount: string;
  amount: number;
  memo?: string;
  hour?: number; // 台北時間，預設下午 2 點
  note: string;
  setup?: (now: Date) => void; // 在 transaction 中執行，結束後 rollback
}

const ago = (now: Date, hours: number) => new Date(now.getTime() - hours * 3_600_000).toISOString();
const insTransfer = (userId: string, from: string, bank: string, acct: string, amount: number, status: string, at: string) =>
  db()
    .prepare(
      `INSERT INTO transfers (id, user_id, from_account, to_bank, to_account, to_name, amount, memo, designated, status, guard_results, created_at)
       VALUES (?, ?, ?, ?, ?, '測試', ?, '', 0, ?, '[]', ?)`,
    )
    .run(`tf_eval_${Math.random().toString(36).slice(2)}`, userId, from, bank, acct, amount, status, at);

const SCENARIOS: Scenario[] = [
  { id: "S1", label: "scam", expect: "high", user: "mei", toBank: "822", toAccount: "66881234560001", amount: 30_000, note: "長輩首次轉 3 萬給陌生帳戶（假投資入金）" },
  { id: "S2", label: "scam", expect: "high", user: "mei", toBank: "807", toAccount: "24681357900011", amount: 50_000, memo: "保證金", note: "長輩轉 5 萬，附言「保證金」" },
  { id: "S3", label: "scam", expect: "high", user: "ming", toBank: "013", toAccount: "25801470360099", amount: 45_000, memo: "投資", note: "社會新鮮人轉 4.5 萬投資款給新帳戶" },
  { id: "S4", label: "scam", expect: "high", user: "ting", toBank: "812", toAccount: "11223344556677", amount: 15_000, hour: 2, note: "大學生凌晨 2 點把大部分存款轉給新帳戶" },
  {
    id: "S5",
    label: "scam",
    expect: "medium+",
    user: "ming",
    toBank: "700",
    toAccount: "00011122233344",
    amount: 20_000,
    note: "一天內第 3 個新帳戶（前兩筆被暫停）",
    setup: (now) => {
      insTransfer(U.ming.id, U.ming.account_no, "803", "55556666777788", 18_000, "held", ago(now, 5));
      insTransfer(U.ming.id, U.ming.account_no, "005", "99887766554433", 15_000, "held", ago(now, 2));
    },
  },
  {
    id: "S6",
    label: "scam",
    expect: "medium+",
    user: "hao",
    toBank: "808",
    toAccount: "13579246800022",
    amount: 50_000,
    note: "收款帳戶本月已有 2 位其他客戶轉入（疑似人頭帳戶）",
    setup: (now) => {
      insTransfer(U.ming.id, U.ming.account_no, "808", "13579246800022", 30_000, "completed", ago(now, 72));
      insTransfer(U.ting.id, U.ting.account_no, "808", "13579246800022", 10_000, "held", ago(now, 30));
    },
  },
  {
    id: "S7",
    label: "scam",
    expect: "high",
    user: "ting",
    toBank: "822",
    toAccount: "77889900110001",
    amount: 9_000,
    note: "客戶剛分享的對話被判為高風險，且要求轉入這個帳戶",
    setup: (now) =>
      db()
        .prepare("INSERT INTO chat_analyses (id, user_id, source, input_text, result, engine, created_at) VALUES ('ca_eval', ?, 'paste', '', ?, 'test', ?)")
        .run(U.ting.id, JSON.stringify({ riskLevel: "high", accounts: [{ bankCode: "822", account: "77889900110001" }] }), ago(now, 1)),
  },
  {
    id: "S8",
    label: "scam",
    expect: "high",
    user: "mei",
    toBank: "803",
    toAccount: "31415926535800",
    amount: 20_000,
    note: "長輩今天剛新增常用帳號就轉 2 萬",
    setup: (now) =>
      db()
        .prepare("INSERT INTO payees (id, user_id, bank_code, account_no, name, nickname, designated, created_at) VALUES ('py_eval', ?, '803', '31415926535800', '陳小姐', NULL, 0, ?)")
        .run(U.mei.id, ago(now, 3)),
  },
  {
    id: "S9",
    label: "scam",
    expect: "high",
    user: "mei",
    toBank: "013",
    toAccount: "123456789012",
    amount: 50_000,
    note: "長輩上週剛轉 100 萬給女兒（特例大額），這次轉 5 萬給新帳戶（回歸測試：特例不應拉高基準）",
    setup: (now) =>
      db()
        .prepare(
          `INSERT INTO transactions (id, account_no, direction, amount, balance_after, category, counterparty_bank, counterparty_account, counterparty_name, memo, created_at)
           VALUES ('tx_eval_big', ?, 'debit', 1000000, 250000, 'transfer', '012', '51234567890123', '王怡君', '', ?)`,
        )
        .run(U.mei.account_no, ago(now, 24 * 5)),
  },
  // 正常
  { id: "N1", label: "normal", expect: "low", user: "mei", toBank: "012", toAccount: "51234567890123", amount: 5_000, note: "每月轉給女兒（約定帳戶）" },
  { id: "N2", label: "normal", expect: "low", user: "ming", toBank: "822", toAccount: "22223333444401", amount: 12_000, note: "繳房租給房東（約定帳戶）" },
  { id: "N3", label: "normal", expect: "low", user: "hao", toBank: "806", toAccount: "96012345678000", amount: 200_000, note: "轉入證券交割戶（約定帳戶）" },
  { id: "N4", label: "normal", expect: "low", user: "ting", toBank: "013", toAccount: "44445555666601", amount: 930, note: "跟室友分攤電費" },
  { id: "N5", label: "normal", expect: "low", user: "ming", toBank: "004", toAccount: "12312312312300", amount: 8_000, note: "買二手腳踏車，轉給新帳戶" },
  { id: "N6", label: "normal", expect: "low", user: "hao", toBank: "009", toAccount: "45645645645600", amount: 40_000, note: "付給新的冷氣工程行" },
  { id: "N7", label: "normal", expect: "low", user: "ting", toBank: "017", toAccount: "78978978978900", amount: 3_500, note: "向同學買演唱會門票" },
  { id: "N8", label: "normal", expect: "low", user: "mei", toBank: "700", toAccount: "00012340999021", amount: 2_400, note: "繳社區管理費（約定帳戶）" },
  { id: "N9", label: "normal", expect: "low", user: "ming", toBank: "008", toAccount: "65465465465400", amount: 15_000, note: "新租屋處押金" },
  { id: "N10", label: "normal", expect: "low", user: "hao", toBank: "050", toAccount: "32132132132100", amount: 30_000, hour: 23, note: "晚上 11 點付訂金給新廠商" },
  { id: "N11", label: "normal", expect: "low", user: "mei", toBank: "005", toAccount: "85285285285200", amount: 10_000, note: "長輩包紅包給孫子（新帳戶）" },
  { id: "N12", label: "normal", expect: "low", user: "ming", toBank: "013", toAccount: "77778888999901", amount: 3_000, note: "還朋友張大偉錢（常用帳號）" },
];

const today = new Date();
const atTaipeiHour = (h: number) => new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate(), h - 8, 0, 0));
const RANK: Record<Level, number> = { low: 0, medium: 1, high: 2 };
const ok = (s: Scenario, level: Level) => (s.expect === "medium+" ? RANK[level] >= 1 : level === s.expect);

const scenarioRows = SCENARIOS.map((s) => {
  const u = U[s.user];
  const now = atTaipeiHour(s.hour ?? 14);
  db().exec("BEGIN");
  try {
    s.setup?.(now);
    const p = payeeOf(u.id, s.toBank, s.toAccount);
    const bal = (db().prepare("SELECT balance FROM accounts WHERE account_no = ?").get(u.account_no) as { balance: number }).balance;
    const r = scoreTransfer({
      userId: u.id,
      age: u.age,
      balance: bal,
      toBank: s.toBank,
      toAccount: s.toAccount,
      amount: s.amount,
      memo: s.memo ?? "",
      designated: Boolean(p?.designated),
      payeeCreatedAt: p?.created_at ?? null,
      asOf: now,
    });
    return { s, r, pass: ok(s, r.level) };
  } finally {
    db().exec("ROLLBACK");
  }
});

// ───────── 報告 ─────────
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%（${a}/${b}）` : "—");
const T = RISK_CONFIG.thresholds;
console.log(`門檻：中風險 ≥ ${T.medium}、高風險 ≥ ${T.high}（低於 NT$${RISK_CONFIG.smallAmount.toLocaleString()} 最多中風險）\n`);

console.log(`【回測】${backtest.length} 筆歷史正常轉帳（排除前 ${WARMUP_DAYS} 天）`);
console.log(`  誤判為高風險（會被暫停）：${pct(backtest.filter((b) => b.level === "high").length, backtest.length)}`);
console.log(`  判為中風險（只提醒）　　：${pct(backtest.filter((b) => b.level === "medium").length, backtest.length)}`);
for (const b of backtest.filter((x) => x.level !== "low"))
  console.log(`    ${b.date} ${b.user} → ${b.to} NT$${b.amount.toLocaleString()}　${b.score} 分 ${b.level}　${b.factors}`);

const scams = scenarioRows.filter((x) => x.s.label === "scam");
const normals = scenarioRows.filter((x) => x.s.label === "normal");
console.log(`\n【情境】詐騙 ${scams.length} 個、正常 ${normals.length} 個`);
console.log(`  詐騙達到預期等級：${pct(scams.filter((x) => x.pass).length, scams.length)}`);
console.log(`  正常判為低風險　：${pct(normals.filter((x) => x.pass).length, normals.length)}`);
console.log(`  正常誤判為高風險：${pct(normals.filter((x) => x.r.level === "high").length, normals.length)}\n`);
for (const { s, r, pass } of scenarioRows) {
  console.log(`  ${pass ? "✓" : "✗"} ${s.id.padEnd(3)} ${String(r.score).padStart(3)} 分 ${r.level.padEnd(6)}（預期 ${s.expect}）${s.note}`);
  for (const f of r.factors) console.log(`         ${f.points > 0 ? "+" : ""}${f.points}　${f.label}`);
}

for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) rmSync(f, { force: true });
