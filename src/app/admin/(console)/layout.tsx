import { Lighthouse } from "lucide-react";
import Link from "next/link";
import { requireStaff } from "@/server/staff-auth";
import { staffLogoutAction } from "../actions";

export default async function ConsoleLayout({ children }: LayoutProps<"/admin">) {
  const staff = await requireStaff();
  return (
    <div className="min-h-screen glass-backdrop">
      <header className="sticky top-0 z-30 px-4 pt-3">
        <div className="max-w-7xl mx-auto h-14 px-4 flex items-center gap-8 bg-white/80 backdrop-blur-xl rounded-xl border border-white shadow-sm">
          <Link href="/admin" className="flex items-center gap-2 font-bold text-slate-900">
            <span className="grid place-items-center w-7 h-7 rounded-lg bg-linear-to-br from-blue-500 to-blue-300 text-white">
              <Lighthouse size={16} />
            </span>
            <span className="flex flex-col leading-none">
              <span>燈塔銀行 交易風控後台</span>
              <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-blue-600/80 mt-1">Lighthouse Bank · Risk Console</span>
            </span>
          </Link>
          <nav className="flex gap-6 text-sm font-semibold text-neutral-500">
            <Link href="/admin" className="hover:text-blue-500 transition">審核佇列</Link>
            <Link href="/admin/watchlist" className="hover:text-blue-500 transition">警示帳戶</Link>
            <Link href="/intro" className="hover:text-blue-500 transition">產品介紹</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-neutral-500">
              {staff.name} · {staff.title}
            </span>
            <form action={staffLogoutAction}>
              <button className="ink-button text-xs rounded-lg px-3 py-1.5 font-bold">登出</button>
            </form>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-6">{children}</main>
    </div>
  );
}
