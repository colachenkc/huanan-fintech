"use server";

import { redirect } from "next/navigation";
import { login, logout } from "@/server/auth";
import { resetDatabase } from "@/server/db";

export async function loginAction(_prev: string | null, formData: FormData) {
  const ok = await login(String(formData.get("username") ?? ""), String(formData.get("password") ?? ""));
  if (!ok) return "帳號或密碼錯誤";
  redirect("/");
}

export async function logoutAction() {
  await logout();
  redirect("/login");
}

export async function resetAction() {
  resetDatabase();
  redirect("/login?reset=1");
}
