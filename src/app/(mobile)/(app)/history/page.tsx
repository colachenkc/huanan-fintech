import Link from "next/link";
import { PageTitle, Tag } from "@/components/bank-ui";
import TxnList, { formatDateTime } from "@/components/TxnList";
import { bankName, ntd } from "@/lib/banks";
import { cn } from "@/lib/utils";
import { requireUser } from "@/server/auth";
import { getRecentTransfers, getTransactions } from "@/server/queries";

const STATUS: Record<string, { label: string; tone: "green" | "amber" | "red" | "neutral" }> = {
  completed: { label: "成功", tone: "green" },
  held: { label: "審核中", tone: "amber" },
  rejected: { label: "失敗", tone: "red" },
  cancelled: { label: "已取消", tone: "neutral" },
};

export default async function HistoryPage(props: PageProps<"/history">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const tab = sp.tab === "transfers" ? "transfers" : "txns";
  const dir = sp.dir === "credit" || sp.dir === "debit" ? sp.dir : undefined;

  const tabCls = (on: boolean) =>
    cn("flex-1 text-center py-2.5 rounded-xl text-[15px] font-semibold transition", on ? "bg-white shadow-sm text-neutral-900" : "text-neutral-500");
  const chip = (on: boolean) =>
    cn("px-4 py-1.5 rounded-full text-sm font-semibold border transition", on ? "btn-primary" : "bg-white/80 border-neutral-200 text-neutral-600");

  return (
    <div className="px-4 pt-6 pb-6 space-y-4">
      <PageTitle title="明細" />
      <div className="flex gap-1 bg-neutral-200/60 p-1 rounded-2xl">
        <Link href="/history" className={tabCls(tab === "txns")}>
          帳戶明細
        </Link>
        <Link href="/history?tab=transfers" className={tabCls(tab === "transfers")}>
          轉帳紀錄
        </Link>
      </div>

      {tab === "txns" ? (
        <>
          <div className="flex gap-2">
            <Link href="/history" className={chip(!dir)}>
              全部
            </Link>
            <Link href="/history?dir=credit" className={chip(dir === "credit")}>
              存入
            </Link>
            <Link href="/history?dir=debit" className={chip(dir === "debit")}>
              支出
            </Link>
          </div>
          <section className="card px-5 py-1">
            <TxnList txns={getTransactions(user.id, { direction: dir })} />
          </section>
        </>
      ) : (
        <section className="card px-5 py-1 divide-y divide-neutral-100">
          {(() => {
            const transfers = getRecentTransfers(user.id, 50);
            if (!transfers.length) return <p className="text-[15px] text-neutral-500 text-center py-8">尚無透過本 App 發起的轉帳</p>;
            return transfers.map((t) => {
              const s = STATUS[t.status];
              return (
                <div key={t.id} className="py-3.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-neutral-900 truncate">{t.to_name}</span>
                    {s ? <Tag tone={s.tone}>{s.label}</Tag> : <Tag>{t.status}</Tag>}
                    <span className="ml-auto text-[15px] font-semibold tabular-nums text-neutral-900">{ntd(t.amount)}</span>
                  </div>
                  <div className="text-[13px] text-neutral-500 mt-1">
                    {formatDateTime(t.created_at)} · {bankName(t.to_bank)} {t.to_account}
                  </div>
                  {t.status_reason && <div className="text-sm text-neutral-600 mt-1.5 leading-relaxed">原因：{t.status_reason}</div>}
                </div>
              );
            });
          })()}
        </section>
      )}
    </div>
  );
}
