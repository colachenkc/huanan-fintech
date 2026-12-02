"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addWatchlist, removeWatchlist, reviewCase, type ReviewAction } from "@/server/admin";
import { requireStaff, staffLogin, staffLogout } from "@/server/staff-auth";

export async function staffLoginAction(_prev: string | null, formData: FormData) {
  const ok = await staffLogin(String(formData.get("username") ?? ""), String(formData.get("password") ?? ""));
  if (!ok) return "帳號或密碼錯誤";
  redirect("/admin");
}

export async function staffLogoutAction() {
  await staffLogout();
  redirect("/admin/login");
}

export async function reviewAction(transferId: string, _prev: string | null, formData: FormData) {
  const staff = await requireStaff();
  const action = String(formData.get("action")) as ReviewAction;
  if (!["release", "reject", "confirm_fraud"].includes(action)) return "無效的操作";
  const note = String(formData.get("note") ?? "").trim();
  if (action !== "release" && !note) return "拒絕或確認詐騙時請填寫審核說明";
  const err = reviewCase(staff, transferId, action, note);
  if (err) return err;
  revalidatePath("/admin", "layout");
  return null;
}

export async function addWatchlistAction(_prev: string | null, formData: FormData) {
  const staff = await requireStaff();
  const bank = String(formData.get("bank") ?? "");
  const account = String(formData.get("account") ?? "").replace(/\D/g, "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!/^\d{3}$/.test(bank) || !/^\d{10,16}$/.test(account) || !reason) return "請填寫銀行、帳號（10–16 碼）與原因";
  addWatchlist(staff, bank, account, reason);
  revalidatePath("/admin/watchlist");
  return null;
}

export async function removeWatchlistAction(bank: string, account: string) {
  await requireStaff();
  removeWatchlist(bank, account);
  revalidatePath("/admin/watchlist");
}
