// 小燈關懷提問：金流評分為中、高風險時，在驗證碼頁問客戶 3–4 個簡單問題
// 回答會變成金流評分的因素（加分），例如「有人在電話上教您操作」→ 中風險升級為高風險而暫停
// 題目和配分是固定的（不靠 LLM）：反應快、結果可預期、評審問起來每一分都說得出原因
import type { RiskFactor } from "./txn-risk";

export interface CareOption {
  id: string;
  label: string;
  points: number;
  /** 加分時在後台顯示的說明（也用於客戶端的白話原因） */
  factor?: string;
}

export interface CareQuestion {
  id: string;
  text: string;
  options: CareOption[];
}

/** 客戶的回答：題目 id → 選項 id */
export type CareAnswers = Record<string, string>;

export const CARE_QUESTIONS: Record<string, CareQuestion> = {
  purpose: {
    id: "purpose",
    text: "這筆錢主要是做什麼用？",
    options: [
      { id: "family", label: "給家人或朋友", points: 0 },
      { id: "shop", label: "買東西或付款", points: 0 },
      { id: "invest", label: "投資、理財", points: 20, factor: "客戶表示用途是投資理財" },
      { id: "fee", label: "對方說要繳保證金、手續費或解凍帳戶", points: 40, factor: "客戶表示對方要求繳保證金／手續費／解凍" },
      { id: "other", label: "其他", points: 0 },
    ],
  },
  guided: {
    id: "guided",
    text: "這次轉帳，有人在電話、LINE 或網路上教您怎麼操作嗎？",
    options: [
      { id: "yes", label: "有", points: 35, factor: "客戶表示有人在電話或網路上指導操作" },
      { id: "no", label: "沒有，我自己操作", points: 0 },
    ],
  },
  secret: {
    id: "secret",
    text: "對方有要求您不要告訴家人或銀行人員嗎？",
    options: [
      { id: "yes", label: "有", points: 35, factor: "客戶表示對方要求保密" },
      { id: "no", label: "沒有", points: 0 },
    ],
  },
  relation: {
    id: "relation",
    text: "您和收款人見過面嗎？",
    options: [
      { id: "met", label: "見過面，確定是本人", points: -10, factor: "客戶表示和收款人見過面、確定是本人" },
      { id: "online", label: "只在網路或電話上聯絡", points: 25, factor: "客戶表示只在網路或電話上和收款人聯絡" },
      { id: "unknown", label: "不認識，帳號是別人給的", points: 30, factor: "客戶表示不認識收款人，帳號是別人提供" },
    ],
  },
};

/**
 * 依這筆轉帳的風險因素挑題：
 * - 一律問用途、有沒有人指導
 * - 首次轉帳的對象問「見過面嗎」，否則問「有沒有要求保密」
 * - 高風險時四題都問（首次轉帳時），讓專員有更多資訊
 */
export function pickQuestions(level: "medium" | "high", factorKeys: string[]): CareQuestion[] {
  const isNew = factorKeys.includes("newPayee") || factorKeys.includes("payeeJustAdded");
  const ids = ["purpose", "guided", isNew ? "relation" : "secret"];
  if (level === "high" && isNew) ids.push("secret");
  return ids.map((id) => CARE_QUESTIONS[id]);
}

export interface CareResult {
  answers: { question: string; answer: string; points: number }[];
  factors: RiskFactor[];
}

/** 把回答換算成金流評分的因素；不認得的題目或選項會被忽略 */
export function scoreCare(answers: CareAnswers, asked: string[]): CareResult {
  const out: CareResult = { answers: [], factors: [] };
  for (const qid of asked) {
    const q = CARE_QUESTIONS[qid];
    const opt = q?.options.find((o) => o.id === answers[qid]);
    if (!q || !opt) continue;
    out.answers.push({ question: q.text, answer: opt.label, points: opt.points });
    if (opt.points !== 0) out.factors.push({ key: `care_${qid}`, label: opt.factor ?? `${q.text}：${opt.label}`, points: opt.points });
  }
  return out;
}

/** 客戶端看到的白話原因（OTP 頁不會用到，留給結果頁／後台以外的地方） */
export const CARE_CUSTOMER_REASON: Record<string, string> = {
  care_purpose: "轉帳用途和常見詐騙相似",
  care_guided: "有人在電話或網路上教您操作",
  care_secret: "對方要求您保密",
  care_relation: "您沒有見過收款人",
};
