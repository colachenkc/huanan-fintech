"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { cancelTransfer, confirmTransfer, createTransfer } from "@/server/transfer/engine";
import { CARE_QUESTIONS } from "@/server/fraud/care";
import type { GuardResult, TransferDraft } from "@/server/transfer/types";

export interface TransferView {
  id: string;
  status: string;
  statusReason: string | null;
  fromAccount: string;
  toBank: string;
  toAccount: string;
  toName: string;
  amount: number;
  memo: string;
  designated: boolean;
  createdAt: string;
  completedAt: string | null;
  balanceAfter?: number;
}

/** OTP 頁的風險提醒（金流評分為中、高風險，或觸發新收款人信任確認時） */
export interface RiskNotice {
  level: "low" | "medium" | "high";
  reasons: string[];
  /** 小燈關懷提問（客戶要全部回答才能送出）；needsEvidence 的選項要再上傳對話截圖或略過 */
  questions: { id: string; text: string; options: { id: string; label: string; needsEvidence?: boolean }[] }[];
  /** 觸發新收款人信任確認：金額達非約定單筆額度的 percent% */
  trustCheck?: { percent: number };
}

export type ActionResult =
  | { ok: true; transfer: TransferView; simulatedSms?: string; notice?: RiskNotice }
  | { ok: false; error: string };

/**
 * 給客戶看的白話說明（後台的因素說明含「P90」「高齡客戶」等內部用語，不適合直接給客戶看）。
 * null 表示這個因素不對客戶顯示。
 */
const CUSTOMER_REASON: Record<string, string | null> = {
  newPayee: "第一次轉帳給這個帳戶",
  amountSpike: "金額比您平常的轉帳高出許多",
  balanceDrain: "這筆會轉出您大部分的存款",
  payeeJustAdded: "收款人是剛剛才新增的帳號",
  night: "在深夜時段轉帳",
  memo: "附言內容和常見的詐騙說法相似",
  velocity: "短時間內轉給了好幾個新帳戶",
  sharedRecipient: "這個收款帳戶近期有異常的轉入紀錄",
  chat: "您分享的對話有詐騙的跡象",
  elderly: null,
  noHistory: null,
};

function riskNotice(guardResults: string): RiskNotice | undefined {
  const risk = (JSON.parse(guardResults) as GuardResult[]).findLast((g) => g.guard === "risk")?.detail as
    | { level: "low" | "medium" | "high"; factors: { key: string; label: string; points: number }[]; careQuestions?: string[]; trustCheck?: { percent: number } }
    | undefined;
  if (!risk || (risk.level === "low" && !risk.careQuestions?.length)) return undefined;
  const reasons = risk.factors
    .filter((f) => f.points > 0)
    .map((f) => (f.key in CUSTOMER_REASON ? CUSTOMER_REASON[f.key] : f.label))
    .filter((r): r is string => Boolean(r));
  // 只把題目和選項文字給客戶端，配分留在伺服器
  const questions = (risk.careQuestions ?? []).map((id) => {
    const q = CARE_QUESTIONS[id];
    return { id: q.id, text: q.text, options: q.options.map((o) => ({ id: o.id, label: o.label, ...(o.needsEvidence && { needsEvidence: true }) })) };
  });
  return { level: risk.level, reasons, questions, ...(risk.trustCheck && { trustCheck: { percent: risk.trustCheck.percent } }) };
}

function view(t: Awaited<ReturnType<typeof createTransfer>> & { ok: true }): TransferView {
  const r = t.transfer;
  return {
    id: r.id,
    status: r.status,
    statusReason: r.status_reason,
    fromAccount: r.from_account,
    toBank: r.to_bank,
    toAccount: r.to_account,
    toName: r.to_name,
    amount: r.amount,
    memo: r.memo,
    designated: Boolean(r.designated),
    createdAt: r.created_at,
    completedAt: r.completed_at,
  };
}

export async function startTransferAction(draft: TransferDraft): Promise<ActionResult> {
  const user = await requireUser();
  const res = await createTransfer(user, { ...draft, amount: Math.round(Number(draft.amount)) });
  if (!res.ok) return { ok: false, error: res.error };
  if (res.transfer.status === "rejected") return { ok: true, transfer: view(res) }; // 安全性阻擋：直接顯示結果頁
  // 模擬簡訊 OTP：正式環境會透過簡訊商發送，這裡直接回傳給畫面顯示
  return {
    ok: true,
    transfer: view(res),
    notice: riskNotice(res.transfer.guard_results),
    simulatedSms: `【燈塔銀行】您的交易驗證碼為 ${res.transfer.otp_code}，轉帳 NT$${res.transfer.amount.toLocaleString()}，5 分鐘內有效。請勿將驗證碼告訴任何人。`,
  };
}

export async function confirmTransferAction(
  transferId: string,
  otp: string,
  careAnswers: Record<string, string> = {},
  evidence?: "uploaded" | "skipped",
): Promise<ActionResult> {
  const user = await requireUser();
  const answers = Object.fromEntries(Object.entries(careAnswers ?? {}).filter(([k, v]) => typeof k === "string" && typeof v === "string").slice(0, 10));
  const ev = evidence === "uploaded" || evidence === "skipped" ? evidence : undefined;
  const res = await confirmTransfer(user, transferId, otp, answers, ev);
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath("/", "layout");
  return { ok: true, transfer: view(res) };
}

export async function cancelTransferAction(transferId: string) {
  const user = await requireUser();
  cancelTransfer(user, transferId);
}
