import Link from "next/link";
import { requireStaff } from "@/server/staff-auth";
import { staffLogoutAction } from "../actions";

export default async function ConsoleLayout({ children }: LayoutProps<"/admin">) {
  const staff = await requireStaff();
  return (
    <div className="min-h-screen glass-backdrop">
      <header className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-6 h-14 flex items-center gap-6">
          <span className="font-semibold">🛡️ 安心銀行 交易風控後台</span>
          <nav className="flex gap-4 text-sm text-slate-300">
            <Link href="/admin" className="hover:text-white">審核佇列</Link>
            <Link href="/admin/watchlist" className="hover:text-white">警示帳戶</Link>
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-slate-300">
              {staff.name} · {staff.title}
            </span>
            <form action={staffLogoutAction}>
              <button className="text-xs bg-white/10 rounded px-2 py-1">登出</button>
            </form>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-6">{children}</main>
    </div>
  );
}
