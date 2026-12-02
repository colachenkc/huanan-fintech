"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { analyzeAndStore, type ChatSource } from "@/server/fraud/chat-store";
import { getTransfer } from "@/server/queries";
import { cancelHeldTransfer } from "@/server/transfer/engine";

export interface ShareInput {
  source: ChatSource;
  text?: string;
  images?: { data: string; mediaType: string }[]; // base64（前端已縮圖）
  transferId?: string;
}

/** 給客戶看的結果：不含分數、模型等內部資訊 */
export interface ShareResult {
  level: "high" | "medium" | "low";
  scamType: string;
  redFlags: { quote: string; reason: string }[];
  advice: string;
  accountMatch: boolean; // 對話中要求轉入的帳號 = 這筆轉帳的收款帳號
  transferStatus: string | null;
}

const MAX_TEXT = 200_000;
const MAX_IMAGES = 3;
const MAX_IMAGE_B64 = 3_000_000;
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function analyzeChatAction(input: ShareInput): Promise<{ ok: true; result: ShareResult } | { ok: false; error: string }> {
  const user = await requireUser();
  const transfer = input.transferId ? getTransfer(input.transferId, user.id) : undefined;
  if (input.transferId && !transfer) return { ok: false, error: "找不到這筆轉帳" };

  const text = typeof input.text === "string" ? input.text.slice(0, MAX_TEXT) : undefined;
  const images = (input.images ?? []).slice(0, MAX_IMAGES);
  if (images.some((i) => !IMAGE_TYPES.has(i.mediaType) || typeof i.data !== "string" || i.data.length > MAX_IMAGE_B64))
    return { ok: false, error: "圖片格式不支援或檔案太大" };
  if (!text?.trim() && !images.length) return { ok: false, error: "請貼上對話、上傳聊天記錄檔或截圖" };

  try {
    const rec = await analyzeAndStore(user, { source: input.source, text, images, transfer: transfer ?? null });
    const r = rec.result;
    revalidatePath("/admin", "layout");
    return {
      ok: true,
      result: {
        level: r.riskLevel,
        scamType: r.scamType,
        redFlags: r.redFlags.map(({ quote, reason }) => ({ quote, reason })),
        advice: r.customerAdvice,
        accountMatch: r.accountCheck === "match",
        transferStatus: transfer?.status ?? null,
      },
    };
  } catch (e) {
    console.error("[share] 分析失敗", e);
    return { ok: false, error: e instanceof Error && /截圖|內容/.test(e.message) ? e.message : "分析失敗，請稍後再試" };
  }
}

export async function cancelHeldAction(transferId: string) {
  const user = await requireUser();
  const ok = cancelHeldTransfer(user, transferId);
  revalidatePath("/", "layout");
  return ok;
}
