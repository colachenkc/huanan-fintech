// 金流評分器：以「這位客戶自己的歷史」為基準，算出可解釋的風險分數（0–100）
// 每個因素各自加減分，後台會列出明細。所有查詢都只看 asOf 之前的資料，所以同一套邏輯可以拿來回測歷史交易。
import { db } from "../db";

export type TxnRiskLevel = "low" | "medium" | "high";

export interface RiskFactor {
  key: string;
  label: string; // 給審核員看的說明
  points: number; // 正數加分、負數減分
}

export interface TxnRisk {
  score: number;
  level: TxnRiskLevel;
  factors: RiskFactor[]; // 只列出有加減分的因素
  baseline: {
    typicalLarge: number; // 過去 180 天轉帳金額的第 90 百分位（比對金額暴增用）
    maxTransfer: number; // 過去 180 天最大單筆轉帳（僅供參考）
    transferCount: number;
    priorToPayee: number; // 過去轉給這個帳戶的次數
  };
}

export interface TxnRiskInput {
  userId: string;
  age: number;
  balance: number;
  toBank: string;
  toAccount: string;
  amount: number;
  memo: string;
  designated: boolean;
  payeeCreatedAt: string | null; // 若收款人在常用帳號名單中，加入的時間
  asOf: Date;
  excludeTransferId?: string; // 計算時排除這筆轉帳本身
}

/** 分數門檻與各因素權重（調整這裡就能重新校準，並用 npm run eval:txn 驗證） */
export const RISK_CONFIG = {
  thresholds: { medium: 35, high: 60 },
  smallAmount: 5_000, // 低於此金額最多只到中風險
  spikeFloor: 3_000, // 比對「平常金額」時的最低基準，避免平常只轉幾百元的人轉幾千元就被當成暴增
  lookbackDays: 180,
  weights: {
    newPayee: 25,
    noHistory: 15,
    spike3: 15,
    spike5: 25,
    spike10: 30,
    drain50: 10,
    drain80: 20,
    payeeJustAdded: 10,
    velocity1: 5,
    velocity2: 15,
    night: 10,
    elderly: 10,
    memo: 20,
    sharedRecipient1: 10,
    sharedRecipient2: 20,
    chatHigh: 40,
    chatMedium: 15,
    designated: -15,
  },
  memoKeywords: ["投資", "保證金", "解凍", "監管", "貨款", "關稅", "手續費", "稅金", "入金", "出金", "儲值", "點數", "認證", "解除"],
};

const DAY = 86_400_000;

/** 已排序陣列的百分位（nearest-rank）。少於 5 筆時用最大值，避免樣本太少時基準偏低 */
function percentile(sorted: number[], p: number) {
  if (!sorted.length) return 0;
  if (sorted.length < 5) return sorted[sorted.length - 1];
  return sorted[Math.min(sorted.length - 1, Math.ceil(p * sorted.length) - 1)];
}

/** 台北時間的小時（0–23） */
function taipeiHour(d: Date) {
  return (d.getUTCHours() + 8) % 24;
}

export function scoreTransfer(input: TxnRiskInput): TxnRisk {
  const W = RISK_CONFIG.weights;
  const asOf = input.asOf.toISOString();
  const since = new Date(input.asOf.getTime() - RISK_CONFIG.lookbackDays * DAY).toISOString();
  const factors: RiskFactor[] = [];
  const add = (key: string, points: number, label: string) => factors.push({ key, points, label });

  // ── 客戶自己的轉帳習慣 ──
  const past = db()
    .prepare(
      `SELECT t.amount, t.counterparty_bank AS bank, t.counterparty_account AS acct
       FROM transactions t JOIN accounts a ON a.account_no = t.account_no
       WHERE a.user_id = ? AND t.direction = 'debit' AND t.category = 'transfer' AND t.created_at >= ? AND t.created_at < ?
       ORDER BY t.amount`,
    )
    .all(input.userId, since, asOf) as { amount: number; bank: string; acct: string }[];
  const base: TxnRisk["baseline"] = {
    typicalLarge: percentile(past.map((p) => p.amount), 0.9),
    maxTransfer: past.at(-1)?.amount ?? 0,
    transferCount: past.length,
    priorToPayee: past.filter((p) => p.bank === input.toBank && p.acct === input.toAccount).length,
  };

  const isNew = base.priorToPayee === 0 && !input.designated;
  if (isNew) add("newPayee", W.newPayee, "首次轉帳給這個帳戶");

  if (base.transferCount === 0) {
    add("noHistory", W.noHistory, "客戶過去沒有轉帳紀錄，無法比對習慣");
  } else {
    // 用 P90 而不是最大值：一筆特例大額（例如付頭期款給約定帳戶）不會把「平常習慣」整個拉高
    const ratio = input.amount / Math.max(base.typicalLarge, RISK_CONFIG.spikeFloor);
    const pts = ratio >= 10 ? W.spike10 : ratio >= 5 ? W.spike5 : ratio >= 3 ? W.spike3 : 0;
    if (pts) add("amountSpike", pts, `金額是客戶平常大額轉帳（P90：NT$${base.typicalLarge.toLocaleString()}）的 ${ratio.toFixed(1)} 倍`);
  }

  // ── 這筆轉帳本身 ──
  const drain = input.balance > 0 ? input.amount / input.balance : 1;
  if (drain >= 0.8) add("balanceDrain", W.drain80, `轉出帳戶餘額的 ${Math.round(drain * 100)}%`);
  else if (drain >= 0.5) add("balanceDrain", W.drain50, `轉出帳戶餘額的 ${Math.round(drain * 100)}%`);

  if (!input.designated && input.payeeCreatedAt && input.asOf.getTime() - Date.parse(input.payeeCreatedAt) < DAY)
    add("payeeJustAdded", W.payeeJustAdded, "收款人是 24 小時內才新增的常用帳號");

  const hour = taipeiHour(input.asOf);
  if (hour < 6) add("night", W.night, `深夜轉帳（${hour} 點）`);

  if (input.age >= 65 && isNew) add("elderly", W.elderly, `高齡客戶（${input.age} 歲）轉帳給新對象`);

  const kw = RISK_CONFIG.memoKeywords.filter((k) => input.memo.includes(k));
  if (kw.length) add("memo", W.memo, `附言含有「${kw.join("、")}」`);

  // ── 24 小時內轉給多少個「新」帳戶（含被暫停的） ──
  const dayAgo = new Date(input.asOf.getTime() - DAY).toISOString();
  const recentNew = db()
    .prepare(
      `WITH recent AS (
         SELECT t.counterparty_bank AS b, t.counterparty_account AS acct FROM transactions t JOIN accounts a ON a.account_no = t.account_no
         WHERE a.user_id = :u AND t.direction = 'debit' AND t.category = 'transfer' AND t.created_at >= :dayAgo AND t.created_at < :asOf
         UNION
         SELECT to_bank, to_account FROM transfers
         WHERE user_id = :u AND status = 'held' AND created_at >= :dayAgo AND created_at < :asOf AND id != :ex
       )
       SELECT COUNT(*) AS n FROM recent r
       WHERE NOT (r.b = :tb AND r.acct = :ta) AND NOT EXISTS (
         SELECT 1 FROM transactions t JOIN accounts a ON a.account_no = t.account_no
         WHERE a.user_id = :u AND t.direction = 'debit' AND t.counterparty_bank = r.b AND t.counterparty_account = r.acct AND t.created_at < :dayAgo
       )`,
    )
    .get({ u: input.userId, dayAgo, asOf, ex: input.excludeTransferId ?? "", tb: input.toBank, ta: input.toAccount }) as { n: number };
  if (recentNew.n >= 2) add("velocity", W.velocity2, `24 小時內已轉給 ${recentNew.n} 個新帳戶`);
  else if (recentNew.n === 1) add("velocity", W.velocity1, "24 小時內已轉給另 1 個新帳戶");

  // ── 其他客戶也在轉帳到這個帳戶（可能是人頭帳戶）──
  if (isNew) {
    const monthAgo = new Date(input.asOf.getTime() - 30 * DAY).toISOString();
    const others = db()
      .prepare(
        `SELECT COUNT(DISTINCT uid) AS n FROM (
           SELECT a.user_id AS uid FROM transactions t JOIN accounts a ON a.account_no = t.account_no
           WHERE t.direction = 'debit' AND t.counterparty_bank = :tb AND t.counterparty_account = :ta AND t.created_at >= :since AND t.created_at < :asOf
           UNION
           SELECT user_id FROM transfers WHERE to_bank = :tb AND to_account = :ta AND status IN ('held', 'rejected', 'completed')
             AND created_at >= :since AND created_at < :asOf
         ) WHERE uid != :u`,
      )
      .get({ tb: input.toBank, ta: input.toAccount, since: monthAgo, asOf, u: input.userId }) as { n: number };
    if (others.n >= 2) add("sharedRecipient", W.sharedRecipient2, `30 天內有 ${others.n} 位其他客戶也轉帳到這個帳戶`);
    else if (others.n === 1) add("sharedRecipient", W.sharedRecipient1, "30 天內有 1 位其他客戶也轉帳到這個帳戶");
  }

  // ── 客戶 24 小時內分享過的對話分析，提到這個帳戶 ──
  const chats = db()
    .prepare("SELECT result FROM chat_analyses WHERE user_id = ? AND created_at >= ? AND created_at < ?")
    .all(input.userId, dayAgo, asOf) as { result: string }[];
  let chat: "high" | "medium" | null = null;
  for (const row of chats) {
    const r = JSON.parse(row.result) as { riskLevel: string; accounts: { bankCode: string | null; account: string }[] };
    const mentions = r.accounts.some((a) => a.account === input.toAccount || (a.bankCode ?? "") + a.account === input.toBank + input.toAccount);
    if (!mentions) continue;
    if (r.riskLevel === "high") chat = "high";
    else if (r.riskLevel === "medium" && chat !== "high") chat = "medium";
  }
  if (chat === "high") add("chat", W.chatHigh, "客戶分享的對話被判定為高風險，且對話中要求轉入這個帳戶");
  else if (chat === "medium") add("chat", W.chatMedium, "客戶分享的對話有可疑特徵，且提到這個帳戶");

  // ── 減分 ──
  if (input.designated) add("designated", W.designated, "約定轉入帳戶（已臨櫃設定）");

  return { ...levelOf(factors, input.amount), factors, baseline: base };
}

function levelOf(factors: RiskFactor[], amount: number): { score: number; level: TxnRiskLevel } {
  const score = Math.max(0, Math.min(100, factors.reduce((s, f) => s + f.points, 0)));
  const T = RISK_CONFIG.thresholds;
  let level: TxnRiskLevel = score >= T.high ? "high" : score >= T.medium ? "medium" : "low";
  if (level === "high" && amount < RISK_CONFIG.smallAmount) level = "medium";
  return { score, level };
}

/** 加上額外因素（例如小燈關懷提問的回答）後重新計算分數與等級 */
export function withExtraFactors(risk: TxnRisk, extra: RiskFactor[], amount: number): TxnRisk {
  if (!extra.length) return risk;
  const factors = [...risk.factors, ...extra];
  return { ...risk, ...levelOf(factors, amount), factors };
}
