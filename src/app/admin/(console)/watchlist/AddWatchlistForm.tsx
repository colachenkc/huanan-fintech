"use client";

import { useActionState } from "react";
import { addWatchlistAction } from "../../actions";

export default function AddWatchlistForm({ banks }: { banks: { code: string; name: string }[] }) {
  const [error, action, pending] = useActionState(addWatchlistAction, null);
  return (
    <form action={action} className="space-y-2">
      <select name="bank" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm">
        {banks.map((b) => (
          <option key={b.code} value={b.code}>
            {b.code} {b.name}
          </option>
        ))}
      </select>
      <input name="account" placeholder="帳號" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono" />
      <input name="reason" placeholder="原因（例：165 通報）" className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm" />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={pending} className="w-full bg-slate-900 text-white rounded-lg py-2 text-sm disabled:opacity-50">新增</button>
    </form>
  );
}
