import { bankName, ntd } from "@/lib/banks";
import type { Txn } from "@/server/queries";

const CATEGORY_ICON: Record<string, string> = { transfer: "⇄", salary: "💰", bill: "🧾", atm: "🏧", interest: "％" };

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
}

export default function TxnList({ txns }: { txns: Txn[] }) {
  if (!txns.length) return <p className="text-sm text-slate-400 text-center py-6">沒有交易紀錄</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {txns.map((t) => (
        <li key={t.id} className="flex items-center gap-3 py-3">
          <span className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-sm shrink-0">{CATEGORY_ICON[t.category] ?? "•"}</span>
          <div className="min-w-0 flex-1">
            <div className="text-sm truncate">{t.counterparty_name ?? "—"}</div>
            <div className="text-[11px] text-slate-400 truncate">
              {formatDateTime(t.created_at)}
              {t.counterparty_bank && ` · ${bankName(t.counterparty_bank)}`}
              {t.memo && ` · ${t.memo}`}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className={`text-sm tabular-nums font-medium ${t.direction === "credit" ? "text-emerald-600" : "text-slate-800"}`}>
              {t.direction === "credit" ? "+" : "−"}
              {t.amount.toLocaleString("zh-TW")}
            </div>
            <div className="text-[11px] text-slate-400 tabular-nums">餘 {ntd(t.balance_after)}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}
