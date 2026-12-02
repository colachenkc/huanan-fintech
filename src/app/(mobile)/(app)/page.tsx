import Link from "next/link";
import TxnList from "@/components/TxnList";
import { ntd } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getAccounts, getRecentTransfers, getTransactions } from "@/server/queries";

export default async function Home() {
  const user = await requireUser();
  const accounts = getAccounts(user.id);
  const recent = getTransactions(user.id, { limit: 6 });
  const total = accounts.reduce((s, a) => s + a.balance, 0);
  const held = getRecentTransfers(user.id, 50).filter((t) => t.status === "held");

  return (
    <div className="pb-6">
      <div className="bg-brand text-white px-5 pb-16 rounded-b-[2rem] shadow-lg shadow-teal-900/10">
        <p className="text-sm text-white/80">{user.name}，您好</p>
      </div>
      <div className="px-4 -mt-12 space-y-4">
        {held.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-sm">
            <div className="text-sm font-medium text-amber-900">⏸️ 您有 {held.length} 筆轉帳正在審核中</div>
            <div className="text-xs text-amber-800 mt-1">
              {held.map((t) => `${t.to_name} ${ntd(t.amount)}`).join("、")}。專員會盡快與您聯繫確認，款項目前尚未扣除。
            </div>
            <div className="flex gap-4 mt-2 text-xs">
              <Link href={`/share?transfer=${held[0].id}`} className="text-brand font-medium">有人叫您轉帳？分享對話 ›</Link>
              <Link href="/history?tab=transfers" className="text-amber-900">查看紀錄 ›</Link>
            </div>
          </div>
        )}
        <section className="glass rounded-2xl p-5">
          <div className="text-xs text-slate-500">台幣總存款</div>
          <div className="text-2xl font-semibold tabular-nums mt-1">{ntd(total)}</div>
          <div className="mt-4 space-y-2">
            {accounts.map((a) => (
              <div key={a.account_no} className="flex justify-between text-sm bg-white/60 rounded-lg px-3 py-2">
                <span>
                  {a.type}
                  <span className="block text-[11px] text-slate-400 font-mono">{a.account_no}</span>
                </span>
                <span className="tabular-nums self-center">{ntd(a.balance)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-4 gap-2 text-center">
          {[
            { href: "/transfer", icon: "💸", label: "轉帳" },
            { href: "/history", icon: "📄", label: "交易明細" },
            { href: "/share", icon: "🛡️", label: "對話檢查" },
            { href: "/history?tab=transfers", icon: "🧾", label: "轉帳紀錄" },
          ].map((q) => (
            <Link key={q.label} href={q.href} className="glass rounded-xl py-3">
              <div className="text-xl">{q.icon}</div>
              <div className="text-[11px] text-slate-600 mt-1">{q.label}</div>
            </Link>
          ))}
        </section>

        <section className="glass rounded-2xl px-4 pt-4 pb-1">
          <div className="flex justify-between items-center">
            <h2 className="text-sm font-semibold">近期交易</h2>
            <Link href="/history" className="text-xs text-brand">全部 ›</Link>
          </div>
          <TxnList txns={recent} />
        </section>
      </div>
    </div>
  );
}
