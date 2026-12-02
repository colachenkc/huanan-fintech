"use client";

import { useActionState } from "react";
import { staffLoginAction } from "../actions";

export default function StaffLoginForm({ username, password }: { username: string; password: string }) {
  const [error, action, pending] = useActionState(staffLoginAction, null);
  return (
    <form action={action} className="bg-white rounded-xl border border-slate-200 p-6 space-y-3">
      <input name="username" defaultValue={username} placeholder="員工代號" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
      <input name="password" type="password" defaultValue={password} placeholder="密碼" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="w-full bg-slate-900 text-white rounded-lg py-2 text-sm disabled:opacity-50">
        {pending ? "登入中…" : "登入"}
      </button>
      <p className="text-xs text-slate-400">Demo 帳號已預先帶入（{username} / {password}）</p>
    </form>
  );
}
