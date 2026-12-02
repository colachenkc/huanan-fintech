// 桌機 Demo 用的「小燈幕後看板」資料：目前登入客戶最近一筆轉帳的評分過程，以及最近一次對話判讀
// 只回傳這位客戶自己的資料
import { db } from "./db";
import type { ChatAnalysis } from "./fraud/analyze";
import { listPatterns } from "./fraud/knowledge";
import type { GuardResult } from "./transfer/types";

const WINDOW_MS = 30 * 60_000; // 只看最近 30 分鐘，避免顯示很久以前的紀錄

interface RiskDetail {
  stage: "preview" | "confirm";
  score: number;
  level: "low" | "medium" | "high";
  factors: { key: string; label: string; points: number }[];
  careQuestions?: string[];
  care?: { question: string; answer: string; points: number }[];
  scoreBeforeCare?: number;
}

export interface LiveSnapshot {
  transfer: {
    id: string;
    status: string;
    statusReason: string | null;
    amount: number;
    toBank: string;
    toAccount: string;
    createdAt: string;
    preview: RiskDetail | null;
    confirm: RiskDetail | null;
    blockedBy: { guard: string; reason: string } | null;
  } | null;
  chat: {
    id: string;
    createdAt: string;
    source: string;
    riskLevel: ChatAnalysis["riskLevel"];
    riskScore: number;
    scamType: string;
    accountCheck: ChatAnalysis["accountCheck"];
    retrieved: { id: string; name: string; kind: string; score: number }[];
    redFlags: ChatAnalysis["redFlags"];
    latencyMs: number;
    engine: string;
  } | null;
}

export function liveSnapshot(userId: string): LiveSnapshot {
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const t = db()
    .prepare("SELECT * FROM transfers WHERE user_id = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1")
    .get(userId, since) as
    | { id: string; status: string; status_reason: string | null; amount: number; to_bank: string; to_account: string; created_at: string; guard_results: string }
    | undefined;
  let transfer: LiveSnapshot["transfer"] = null;
  if (t) {
    const guards = JSON.parse(t.guard_results) as GuardResult[];
    const risks = guards.filter((g) => g.guard === "risk").map((g) => g.detail as unknown as RiskDetail);
    const blocker = guards.find((g) => g.decision === "block");
    transfer = {
      id: t.id,
      status: t.status,
      statusReason: t.status_reason,
      amount: t.amount,
      toBank: t.to_bank,
      toAccount: t.to_account,
      createdAt: t.created_at,
      preview: risks.find((r) => r.stage === "preview") ?? null,
      confirm: risks.find((r) => r.stage === "confirm") ?? null,
      blockedBy: blocker ? { guard: blocker.guard, reason: blocker.reason ?? "" } : null,
    };
  }

  const c = db()
    .prepare("SELECT id, source, result, created_at FROM chat_analyses WHERE user_id = ? AND created_at >= ? ORDER BY created_at DESC LIMIT 1")
    .get(userId, since) as { id: string; source: string; result: string; created_at: string } | undefined;
  let chat: LiveSnapshot["chat"] = null;
  if (c) {
    const r = JSON.parse(c.result) as ChatAnalysis;
    const cards = new Map(listPatterns("all").map((p) => [p.id, p]));
    chat = {
      id: c.id,
      createdAt: c.created_at,
      source: c.source,
      riskLevel: r.riskLevel,
      riskScore: r.riskScore,
      scamType: r.scamType,
      accountCheck: r.accountCheck,
      retrieved: r.retrieved.slice(0, 4).map((x) => ({ id: x.id, name: cards.get(x.id)?.name ?? x.id, kind: cards.get(x.id)?.kind ?? "scam", score: x.score })),
      redFlags: r.redFlags.slice(0, 3),
      latencyMs: r.latencyMs,
      engine: r.engine,
    };
  }
  return { transfer, chat };
}
