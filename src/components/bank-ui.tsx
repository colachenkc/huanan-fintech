// 行動銀行共用的視覺元件（風格與產品介紹頁一致：淡藍、白色毛玻璃卡片、藍色漸層圖示、粗字標題）
import type { LucideIcon } from "lucide-react";
import { ShieldCheck } from "lucide-react";
import type React from "react";
import { cn } from "@/lib/utils";

export function Logo({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const box = { sm: "w-7 h-7", md: "w-8 h-8", lg: "w-11 h-11" }[size];
  const icon = { sm: 15, md: 17, lg: 24 }[size];
  const text = { sm: "text-base", md: "text-lg", lg: "text-2xl" }[size];
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className={cn("grid place-items-center rounded-xl bg-linear-to-br from-blue-500 to-blue-300 text-white shadow-sm shadow-blue-500/30", box)}>
        <ShieldCheck size={icon} strokeWidth={2.2} />
      </span>
      <span className={cn("font-bold tracking-tight text-neutral-900", text)}>安心銀行</span>
    </span>
  );
}

/** 白色膠囊＋藍色漸層小標籤（產品介紹頁的「New」標籤樣式） */
export function PillBadge({ tag, children, className }: { tag: string; children?: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 bg-white pl-1 pr-3 py-1 rounded-full shadow-lg shadow-blue-500/15 border-2 border-white text-[13px] font-medium text-neutral-800",
        className,
      )}
    >
      <span className="bg-linear-to-br from-blue-500 to-blue-300 text-white px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-wider whitespace-nowrap">
        {tag}
      </span>
      {children && <span className="whitespace-nowrap">{children}</span>}
    </span>
  );
}

export function PageTitle({ title, subtitle, eyebrow }: { title: React.ReactNode; subtitle?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="px-1">
      {eyebrow && <div className="mb-3">{eyebrow}</div>}
      <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-neutral-900">{title}</h1>
      {subtitle && <p className="text-[15px] text-neutral-500 mt-1.5 leading-relaxed">{subtitle}</p>}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-[17px] font-semibold tracking-tight text-neutral-900">{children}</h2>
      {action}
    </div>
  );
}

const TONE = {
  blue: "bg-linear-to-br from-blue-500 to-blue-300 text-white shadow-sm shadow-blue-500/25",
  soft: "bg-blue-50 text-blue-600",
  amber: "bg-linear-to-br from-amber-500 to-amber-300 text-white",
  red: "bg-linear-to-br from-red-500 to-rose-400 text-white",
  green: "bg-linear-to-br from-emerald-500 to-emerald-300 text-white",
  neutral: "bg-neutral-100 text-neutral-500",
};

export function IconTile({ icon: Icon, tone = "blue", size = "md" }: { icon: LucideIcon; tone?: keyof typeof TONE; size?: "sm" | "md" | "lg" }) {
  const box = { sm: "w-9 h-9 rounded-xl", md: "w-11 h-11 rounded-xl", lg: "w-16 h-16 rounded-2xl" }[size];
  const icon = { sm: 17, md: 21, lg: 30 }[size];
  return (
    <span className={cn("grid place-items-center shrink-0", box, TONE[tone])}>
      <Icon size={icon} strokeWidth={2} />
    </span>
  );
}

/** 標籤（約定、常用、狀態等） */
export function Tag({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "blue" | "neutral" | "green" | "amber" | "red" }) {
  const cls = {
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    neutral: "bg-neutral-100 text-neutral-600 border-neutral-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-100",
    amber: "bg-amber-50 text-amber-800 border-amber-100",
    red: "bg-red-50 text-red-700 border-red-100",
  }[tone];
  return <span className={cn("inline-flex items-center text-xs font-semibold rounded-full border px-2 py-0.5 whitespace-nowrap", cls)}>{children}</span>;
}
