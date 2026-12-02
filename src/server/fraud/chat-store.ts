// 對話分析紀錄：存檔、查詢（客戶端結果頁、後台案件頁、金流評分都會用到）
import type { SessionUser } from "../auth";
import { db, newId } from "../db";
import type { Transfer } from "../queries";
import type { GuardResult } from "../transfer/types";
import { analyzeConversation, type ChatAnalysis } from "./analyze";

export type ChatSource = "paste" | "file" | "image";

export interface ChatRecord {
  id: string;
  userId: string;
  transferId: string | null;
  source: ChatSource;
  inputText: string; // 截圖則為辨識出的文字
  result: ChatAnalysis;
  createdAt: string;
}

interface Row {
  id: string;
  user_id: string;
  transfer_id: string | null;
  source: ChatSource;
  input_text: string;
  result: string;
  created_at: string;
}
const toRecord = (r: Row): ChatRecord => ({
  id: r.id,
  userId: r.user_id,
  transferId: r.transfer_id,
  source: r.source,
  inputText: r.input_text,
  result: JSON.parse(r.result),
  createdAt: r.created_at,
});

/** 分析客戶分享的對話並存檔。transfer 有值時會比對收款帳號。 */
export async function analyzeAndStore(
  user: SessionUser,
  input: { source: ChatSource; text?: string; images?: { data: string; mediaType: string }[]; transfer: Transfer | null },
): Promise<ChatRecord> {
  const t = input.transfer;
  const result = await analyzeConversation({
    text: input.text,
    images: input.images,
    transfer: t ? { amount: t.amount, toBank: t.to_bank, toAccount: t.to_account, toName: t.to_name } : null,
    customer: { age: user.age },
  });
  const id = newId("ca");
  const createdAt = new Date().toISOString();
  const inputText = input.source === "image" ? result.transcript : (input.text ?? "");
  db()
    .prepare(
      `INSERT INTO chat_analyses (id, user_id, transfer_id, source, input_text, result, engine, latency_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, user.id, t?.id ?? null, input.source, inputText, JSON.stringify(result), result.engine, result.latencyMs, createdAt);
  // 綁定轉帳時，把結果記進這筆轉帳的檢查紀錄（後台的檢查紀錄表看得到）
  if (t) {
    const guards = JSON.parse(t.guard_results) as GuardResult[];
    guards.push({
      guard: "chat",
      decision: result.riskLevel === "high" ? "hold" : "allow",
      reason: result.summary,
      detail: { analysisId: id, level: result.riskLevel, scamType: result.scamType, accountCheck: result.accountCheck },
    });
    db().prepare("UPDATE transfers SET guard_results = ? WHERE id = ?").run(JSON.stringify(guards), t.id);
  }
  return { id, userId: user.id, transferId: t?.id ?? null, source: input.source, inputText, result, createdAt };
}

export function getChatRecord(id: string, userId: string) {
  const r = db().prepare("SELECT * FROM chat_analyses WHERE id = ? AND user_id = ?").get(id, userId) as Row | undefined;
  return r ? toRecord(r) : null;
}

/** 後台：和這筆轉帳有關的對話分析（直接綁定的，或 24 小時內提到同一個收款帳戶的） */
export function chatsForTransfer(t: Transfer): ChatRecord[] {
  const rows = db()
    .prepare(
      `SELECT * FROM chat_analyses
       WHERE transfer_id = ? OR (user_id = ? AND transfer_id IS NULL AND created_at >= ? AND created_at <= ?)
       ORDER BY created_at DESC`,
    )
    .all(t.id, t.user_id, new Date(Date.parse(t.created_at) - 86_400_000).toISOString(), new Date().toISOString()) as unknown as Row[];
  return rows.map(toRecord).filter(
    (r) =>
      r.transferId === t.id ||
      r.result.accounts.some((a) => a.account === t.to_account || (a.bankCode ?? "") + a.account === t.to_bank + t.to_account),
  );
}
