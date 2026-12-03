import { ArrowDownLeft, ArrowUpRight, Banknote, Landmark, Percent, ReceiptText } from "lucide-react";
import { IconTile } from "@/components/bank-ui";
import { bankName, ntd } from "@/lib/banks";
import type { Txn } from "@/server/queries";

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Taipei" });
}

function iconFor(t: Txn) {
  if (t.category === "salary") return { icon: Landmark, tone: "green" as const };
  if (t.category === "bill") return { icon: ReceiptText, tone: "soft" as const };
  if (t.category === "atm") return { icon: Banknote, tone: "soft" as const };
  if (t.category === "interest") return { icon: Percent, tone: "green" as const };
  return t.direction === "credit" ? { icon: ArrowDownLeft, tone: "green" as const } : { icon: ArrowUpRight, tone: "soft" as const };
}

export default function TxnList({ txns }: { txns: Txn[] }) {
  if (!txns.length) return <p className="text-[15px] text-neutral-500 text-center py-8">沒有交易紀錄</p>;
  return (
    <ul className="divide-y divide-neutral-100">
      {txns.map((t) => {
        const ic = iconFor(t);
        return (
          <li key={t.id} className="flex items-center gap-3 py-3.5">
            <IconTile icon={ic.icon} tone={ic.tone} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium text-neutral-900 truncate">{t.counterparty_name ?? "—"}</div>
              <div className="text-[13px] text-neutral-500 truncate mt-0.5">
                {formatDateTime(t.created_at)}
                {t.counterparty_bank && ` · ${bankName(t.counterparty_bank)}`}
                {t.memo && ` · ${t.memo}`}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className={`text-[15px] tabular-nums font-semibold ${t.direction === "credit" ? "text-emerald-600" : "text-neutral-900"}`}>
                {t.direction === "credit" ? "+" : "−"}
                {t.amount.toLocaleString("zh-TW")}
              </div>
              <div className="text-xs text-neutral-500 tabular-nums mt-0.5">餘 {ntd(t.balance_after)}</div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
