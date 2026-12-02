"use client";

import { useActionState } from "react";
import { addPayeeAction } from "./actions";

export default function AddPayeeForm({ banks }: { banks: { code: string; name: string }[] }) {
  const [error, action, pending] = useActionState(addPayeeAction, null);
  return (
    <form action={action} className="bg-white rounded-2xl shadow-sm p-4 space-y-2">
      <h2 className="text-sm font-semibold mb-1">新增常用帳號</h2>
      <select name="bank" className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm">
        {banks.map((b) => (
          <option key={b.code} value={b.code}>
            {b.code} {b.name}
          </option>
        ))}
      </select>
      <input name="account" inputMode="numeric" placeholder="帳號" className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm font-mono" />
      <input name="name" placeholder="戶名" className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm" />
      <input name="nickname" placeholder="暱稱（選填）" className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="w-full bg-brand text-white rounded-xl py-2.5 text-sm disabled:opacity-50">
        {pending ? "新增中…" : "新增"}
      </button>
    </form>
  );
}
