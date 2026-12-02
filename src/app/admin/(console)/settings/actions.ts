"use server";

import { revalidatePath } from "next/cache";
import { setTrustCheck } from "@/server/settings";
import { requireStaff } from "@/server/staff-auth";

export async function saveTrustCheckAction(_prev: string | null, formData: FormData) {
  const staff = await requireStaff();
  const percent = Number(formData.get("percent"));
  if (!Number.isFinite(percent) || percent < 10 || percent > 100) return "比例需介於 10% 到 100%";
  setTrustCheck({ enabled: formData.get("enabled") === "on", percent }, staff.id);
  revalidatePath("/admin/settings");
  return "已儲存，下一筆轉帳立即生效";
}
