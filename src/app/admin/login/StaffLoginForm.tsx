"use client";

import { useActionState } from "react";
import { staffLoginAction } from "../actions";

export default function StaffLoginForm({ username, password }: { username: string; password: string }) {
  const [error, action, pending] = useActionState(staffLoginAction, null);
  return (
    <form action={action} className="card p-6 space-y-2.5">
      <input name="username" defaultValue={username} placeholder="員工代號" className="field" />
      <input name="password" type="password" defaultValue={password} placeholder="密碼" className="field" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="w-full ink-button rounded-xl py-3 text-[15px] font-bold disabled:opacity-50">
        {pending ? "登入中…" : "登入"}
      </button>
      <p className="text-[13px] text-neutral-500">Demo 帳號已預先帶入（{username} / {password}）</p>
    </form>
  );
}
