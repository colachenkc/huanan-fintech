"use client";

import { ArrowLeftRight, House, ReceiptText, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/", label: "首頁", icon: House },
  { href: "/transfer", label: "轉帳", icon: ArrowLeftRight },
  { href: "/history", label: "明細", icon: ReceiptText },
  { href: "/payees", label: "常用帳號", icon: Users },
];

export default function TabBar() {
  const path = usePathname();
  return (
    <nav className="shrink-0 px-4 pb-4 pt-2">
      <div className="grid grid-cols-4 p-1.5 rounded-2xl bg-white/85 backdrop-blur-xl border border-white shadow-[0_8px_24px_rgba(37,99,235,0.10)]">
        {TABS.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={cn(
                "flex flex-col items-center gap-1 py-2 rounded-xl text-xs font-semibold transition",
                active ? "bg-blue-50 text-blue-600" : "text-neutral-500 hover:text-neutral-800",
              )}
            >
              <t.icon size={20} strokeWidth={active ? 2.3 : 2} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
