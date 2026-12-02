"use client";

import { useActionState } from "react";
import { addPayeeAction } from "./actions";

export default function AddPayeeForm({ banks }: { banks: { code: string; name: string }[] }) {
  const [error, action, pending] = useActionState(addPayeeAction, null);
  return (
    <form action={action} className="card p-5 space-y-2.5">
      <h2 className="text-[17px] font-semibold tracking-tight text-neutral-900 mb-1">新增常用帳號</h2>
      <select name="bank" className="field">
        {banks.map((b) => (
          <option key={b.code} value={b.code}>
            {b.code} {b.name}
          </option>
        ))}
      </select>
      <input name="account" inputMode="numeric" placeholder="帳號" className="field font-mono" />
      <input name="name" placeholder="戶名" className="field" />
      <input name="nickname" placeholder="暱稱（選填）" className="field" />
      {error && <p className="text-sm font-medium text-red-600">{error}</p>}
      <button disabled={pending} className="w-full btn-primary rounded-xl py-3 text-[15px] disabled:opacity-50">
        {pending ? "新增中…" : "新增"}
      </button>
    </form>
  );
}
