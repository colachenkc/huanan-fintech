"use server";

import { revalidatePath } from "next/cache";
import { importManual, setPatternStatus, sync165 } from "@/server/fraud/intel";
import { requireStaff } from "@/server/staff-auth";

export async function syncNowAction(): Promise<string> {
  await requireStaff();
  // 專員手動按：最多整理 3 則（約 30 秒），其餘留給每日排程
  const r = await sync165({ trigger: "manual", limit: 3 });
  revalidatePath("/admin/knowledge");
  if (r.error) return `同步失敗：${r.error}`;
  return `已下載 ${r.fetched} 則（新增 ${r.new_items} 則），整理 ${r.processed} 則，產生 ${r.drafted} 張待審核手法卡`;
}

export async function importAction(_prev: string | null, formData: FormData): Promise<string | null> {
  const staff = await requireStaff();
  const title = String(formData.get("title") ?? "").trim();
  const content = String(formData.get("content") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  if (!title || content.length < 20) return "請填寫標題，內容至少 20 字";
  if (url && !/^https?:\/\//.test(url)) return "網址需以 http:// 或 https:// 開頭";
  try {
    const item = await importManual(staff.id, { title, content: content.slice(0, 4000), url });
    revalidatePath("/admin/knowledge");
    if (item.status === "drafted") return "OK:已產生待審核手法卡，請在上方確認後上架";
    if (item.status === "duplicate") return `OK:與既有手法卡 ${item.pattern_id} 重複，未新增（${item.note}）`;
    if (item.status === "irrelevant") return `OK:判斷不是詐騙手法，未新增（${item.note}）`;
    return `整理失敗：${item.note}`;
  } catch (e) {
    return e instanceof Error ? e.message : "整理失敗";
  }
}

export async function reviewPatternAction(id: string, decision: "approve" | "reject" | "retire") {
  await requireStaff();
  setPatternStatus(id, decision === "approve" ? "active" : "retired");
  revalidatePath("/admin/knowledge");
}
