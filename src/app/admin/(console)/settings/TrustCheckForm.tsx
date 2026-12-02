"use client";

import { useActionState, useState } from "react";
import { ntd } from "@/lib/banks";
import { cn } from "@/lib/utils";
import { saveTrustCheckAction } from "./actions";

const STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

export default function TrustCheckForm({
  enabled: initialEnabled,
  percent: initialPercent,
  customers,
}: {
  enabled: boolean;
  percent: number;
  customers: { name: string; age: number; single: number }[];
}) {
  const [msg, action, pending] = useActionState(saveTrustCheckAction, null);
  const [enabled, setEnabled] = useState(initialEnabled);
  const [percent, setPercent] = useState(initialPercent);
  return (
    <form action={action} className="space-y-5">
      <label className="flex items-center gap-3 cursor-pointer select-none">
        <input type="checkbox" name="enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="size-4 accent-blue-600" />
        <span className="text-sm font-semibold text-neutral-800">啟用新收款人信任確認</span>
      </label>

      <div className={cn(!enabled && "opacity-40 pointer-events-none")}>
        <div className="text-sm font-semibold text-neutral-700">觸發門檻：轉給新收款人，金額達非約定單筆額度的</div>
        <input type="hidden" name="percent" value={percent} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {STEPS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPercent(p)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm tabular-nums transition",
                p === percent ? "border-blue-500 bg-blue-50 text-blue-700 font-semibold" : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300",
              )}
            >
              {p}%
            </button>
          ))}
        </div>

        <table className="w-full text-sm mt-4">
          <thead className="text-xs text-slate-500 text-left">
            <tr>
              <th className="font-normal py-1">客戶</th>
              <th className="font-normal text-right">非約定單筆額度</th>
              <th className="font-normal text-right">轉給新收款人達此金額就確認</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((c) => (
              <tr key={c.name}>
                <td className="py-2">
                  {c.name} <span className="text-xs text-neutral-400">{c.age} 歲</span>
                </td>
                <td className="text-right tabular-nums text-neutral-600">{ntd(c.single)}</td>
                <td className="text-right tabular-nums font-semibold text-blue-700">{ntd(Math.ceil((c.single * percent) / 100))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center gap-3">
        <button disabled={pending} className="ink-button rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50">
          {pending ? "儲存中…" : "儲存設定"}
        </button>
        {msg && <span className={cn("text-sm", msg.startsWith("已儲存") ? "text-emerald-700" : "text-red-600")}>{msg}</span>}
      </div>
    </form>
  );
}
