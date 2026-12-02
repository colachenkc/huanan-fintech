"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "首頁", icon: "🏠" },
  { href: "/transfer", label: "轉帳", icon: "💸" },
  { href: "/history", label: "明細", icon: "📄" },
  { href: "/payees", label: "常用帳號", icon: "👥" },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="shrink-0 bg-white border-t border-slate-200 grid grid-cols-4 pb-2">
      {TABS.map((t) => {
        const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} className={`flex flex-col items-center py-2 text-[11px] ${active ? "text-brand font-medium" : "text-slate-500"}`}>
            <span className="text-lg leading-none mb-0.5">{t.icon}</span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
