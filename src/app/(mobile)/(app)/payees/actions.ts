"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { db, newId } from "@/server/db";

export async function addPayeeAction(_prev: string | null, formData: FormData) {
  const user = await requireUser();
  const bank = String(formData.get("bank") ?? "");
  const account = String(formData.get("account") ?? "").replace(/\D/g, "");
  const name = String(formData.get("name") ?? "").trim();
  const nickname = String(formData.get("nickname") ?? "").trim() || null;
  if (!/^\d{3}$/.test(bank) || !/^\d{10,16}$/.test(account) || !name) return "請填寫正確的銀行、帳號（10–16 碼）與戶名";
  try {
    db()
      .prepare("INSERT INTO payees (id, user_id, bank_code, account_no, name, nickname, designated, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)")
      .run(newId("py"), user.id, bank, account, name, nickname, new Date().toISOString());
  } catch {
    return "此帳號已在常用名單中";
  }
  revalidatePath("/payees");
  return null;
}

export async function deletePayeeAction(payeeId: string) {
  const user = await requireUser();
  // 約定帳號需臨櫃辦理，不能從 App 刪除
  db().prepare("DELETE FROM payees WHERE id = ? AND user_id = ? AND designated = 0").run(payeeId, user.id);
  revalidatePath("/payees");
}
