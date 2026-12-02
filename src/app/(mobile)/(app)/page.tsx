import { ArrowLeftRight, ChevronRight, History, PauseCircle, ReceiptText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { IconTile, PageTitle, PillBadge, SectionTitle } from "@/components/bank-ui";
import TxnList from "@/components/TxnList";
import { ntd } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getAccounts, getRecentTransfers, getTransactions } from "@/server/queries";

function greeting(now = new Date()) {
  const h = (now.getUTCHours() + 8) % 24; // 台北時間
  if (h < 5) return "晚安";
  if (h < 11) return "早安";
  if (h < 18) return "午安";
  return "晚安";
}

const QUICK = [
  { href: "/transfer", icon: ArrowLeftRight, label: "轉帳" },
  { href: "/history", icon: ReceiptText, label: "交易明細" },
  { href: "/share", icon: ShieldCheck, label: "對話檢查" },
  { href: "/history?tab=transfers", icon: History, label: "轉帳紀錄" },
];

export default async function Home() {
  const user = await requireUser();
  const accounts = getAccounts(user.id);
  const recent = getTransactions(user.id, { limit: 6 });
  const total = accounts.reduce((s, a) => s + a.balance, 0);
  const held = getRecentTransfers(user.id, 50).filter((t) => t.status === "held");

  return (
    <div className="px-4 pt-6 pb-6 space-y-5">
      <PageTitle
        eyebrow={<PillBadge tag="小燈守護中">每筆轉帳都幫您照看</PillBadge>}
        title={
          <>
            {greeting()}，<br />
            歡迎回來
          </>
        }
      />

      {held.length > 0 && (
        <section className="rounded-3xl bg-amber-50/90 border border-amber-200 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <IconTile icon={PauseCircle} tone="amber" size="sm" />
            <div className="min-w-0">
              <div className="text-[15px] font-semibold text-amber-950">您有 {held.length} 筆轉帳正在審核中</div>
              <ul className="mt-1.5 space-y-0.5">
                {held.map((t) => (
                  <li key={t.id} className="flex justify-between gap-3 text-sm font-semibold text-amber-950">
                    <span className="truncate">{t.to_name}</span>
                    <span className="tabular-nums whitespace-nowrap">{ntd(t.amount)}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-amber-900/90 mt-1.5">
                款項尚未扣除，
                <br />
                專員會盡快與您聯繫。
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <Link href={`/share?transfer=${held[0].id}`} className="ink-button rounded-xl py-2.5 text-sm font-semibold text-center">
              有人叫我轉帳
            </Link>
            <Link href="/history?tab=transfers" className="btn-soft rounded-xl py-2.5 text-sm text-center">
              查看紀錄
            </Link>
          </div>
        </section>
      )}

      <section className="card p-5">
        <div className="text-sm font-medium text-neutral-500">台幣總存款</div>
        <div className="text-[34px] leading-none font-semibold tracking-tight tabular-nums text-neutral-900 mt-2">{ntd(total)}</div>
        <div className="mt-5 space-y-2">
          {accounts.map((a) => (
            <div key={a.account_no} className="flex items-center justify-between rounded-2xl bg-neutral-50 border border-neutral-100 px-4 py-3">
              <div>
                <div className="text-[15px] font-medium text-neutral-900">{a.type}</div>
                <div className="text-[13px] text-neutral-500 font-mono mt-0.5">{a.account_no}</div>
              </div>
              <div className="text-[15px] font-semibold tabular-nums text-neutral-900">{ntd(a.balance)}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <Link href="/transfer" className="btn-primary rounded-xl py-3 text-[15px] text-center">
            轉帳
          </Link>
          <Link href="/history" className="btn-soft rounded-xl py-3 text-[15px] text-center">
            交易明細
          </Link>
        </div>
      </section>

      <section className="grid grid-cols-4 gap-2.5">
        {QUICK.map((q) => (
          <Link key={q.label} href={q.href} className="card rounded-2xl! flex flex-col items-center gap-2 py-3.5">
            <IconTile icon={q.icon} size="sm" />
            <span className="text-[13px] font-semibold text-neutral-700">{q.label}</span>
          </Link>
        ))}
      </section>

      <section className="card px-5 pt-5 pb-2">
        <SectionTitle
          action={
            <Link href="/history" className="inline-flex items-center text-sm font-semibold text-blue-600">
              全部 <ChevronRight size={16} />
            </Link>
          }
        >
          近期交易
        </SectionTitle>
        <TxnList txns={recent} />
      </section>
    </div>
  );
}
