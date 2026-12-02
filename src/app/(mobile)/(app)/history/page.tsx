import Link from "next/link";
import TxnList, { formatDateTime } from "@/components/TxnList";
import { bankName, ntd } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getRecentTransfers, getTransactions } from "@/server/queries";

const STATUS: Record<string, { label: string; cls: string }> = {
  completed: { label: "成功", cls: "bg-emerald-100 text-emerald-700" },
  held: { label: "審核中", cls: "bg-amber-100 text-amber-700" },
  rejected: { label: "失敗", cls: "bg-red-100 text-red-700" },
  cancelled: { label: "已取消", cls: "bg-slate-100 text-slate-500" },
};

export default async function HistoryPage(props: PageProps<"/history">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const tab = sp.tab === "transfers" ? "transfers" : "txns";
  const dir = sp.dir === "credit" || sp.dir === "debit" ? sp.dir : undefined;

  const tabCls = (on: boolean) => `flex-1 text-center py-2 rounded-lg text-sm ${on ? "bg-white shadow-sm font-medium" : "text-slate-500"}`;
  const chip = (on: boolean) => `px-3 py-1 rounded-full text-xs border ${on ? "bg-brand text-white border-brand" : "border-slate-200 bg-white"}`;

  return (
    <div className="p-4 space-y-3">
      <div className="flex gap-1 bg-slate-200/70 p-1 rounded-xl">
        <Link href="/history" className={tabCls(tab === "txns")}>帳戶明細</Link>
        <Link href="/history?tab=transfers" className={tabCls(tab === "transfers")}>轉帳紀錄</Link>
      </div>

      {tab === "txns" ? (
        <>
          <div className="flex gap-2">
            <Link href="/history" className={chip(!dir)}>全部</Link>
            <Link href="/history?dir=credit" className={chip(dir === "credit")}>存入</Link>
            <Link href="/history?dir=debit" className={chip(dir === "debit")}>支出</Link>
          </div>
          <section className="bg-white rounded-2xl shadow-sm px-4">
            <TxnList txns={getTransactions(user.id, { direction: dir })} />
          </section>
        </>
      ) : (
        <section className="bg-white rounded-2xl shadow-sm px-4 divide-y divide-slate-100">
          {(() => {
            const transfers = getRecentTransfers(user.id, 50);
            if (!transfers.length) return <p className="text-sm text-slate-400 text-center py-6">尚無透過本 App 發起的轉帳</p>;
            return transfers.map((t) => (
              <div key={t.id} className="py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium truncate">{t.to_name}</span>
                  <span className={`text-[10px] rounded px-1.5 py-0.5 ${STATUS[t.status]?.cls}`}>{STATUS[t.status]?.label ?? t.status}</span>
                  <span className="ml-auto text-sm tabular-nums">{ntd(t.amount)}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  {formatDateTime(t.created_at)} · {bankName(t.to_bank)} {t.to_account}
                </div>
                {t.status_reason && <div className="text-[11px] text-slate-500 mt-1">原因：{t.status_reason}</div>}
              </div>
            ));
          })()}
        </section>
      )}
    </div>
  );
}
