// 行動銀行共用的視覺元件（風格與產品介紹頁一致：淡藍、白色毛玻璃卡片、藍色漸層圖示、粗字標題）
import type { LucideIcon } from "lucide-react";
import { Lighthouse } from "lucide-react";
import type React from "react";
import { cn } from "@/lib/utils";

/** 把每個字平均撐開到容器寬度（讓中文與英文名稱左右對齊） */
function Spread({ text, className }: { text: string; className?: string }) {
  return (
    <span aria-hidden className={cn("flex justify-between", className)}>
      {[...text].map((c, i) => (
        <span key={i}>{c === " " ? "\u00a0" : c}</span>
      ))}
    </span>
  );
}

/**
 * 銀行字標：粗體中文名＋漸層底線＋英文名，中英文兩行左右等寬。
 * 寬度取兩行中較寬者，另一行自動平均撐開。
 */
export function Wordmark({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const zh = { sm: "text-[17px]", md: "text-[20px]", lg: "text-[26px]" }[size];
  const en = { sm: "text-[7.5px]", md: "text-[8.5px]", lg: "text-[11px]" }[size];
  const bar = { sm: "h-[2.5px] my-[3px]", md: "h-[3px] my-[3px]", lg: "h-[4px] my-1" }[size];
  return (
    <span role="img" aria-label="燈塔銀行 Lighthouse Bank" className={cn("inline-flex flex-col leading-none", className)}>
      <Spread text="燈塔銀行" className={cn("font-black text-neutral-900", zh)} />
      <span className={cn("rounded-full bg-linear-to-r from-blue-500 via-indigo-500 to-pink-500", bar)} />
      <Spread text="LIGHTHOUSE BANK" className={cn("font-extrabold text-neutral-500", en)} />
    </span>
  );
}

export function Logo({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const box = { sm: "w-8 h-8", md: "w-9 h-9", lg: "w-12 h-12" }[size];
  const icon = { sm: 17, md: 19, lg: 26 }[size];
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className={cn("grid place-items-center rounded-xl bg-linear-to-br from-blue-500 to-blue-300 text-white shadow-sm shadow-blue-500/30", box)}>
        <Lighthouse size={icon} strokeWidth={2.2} />
      </span>
      <Wordmark size={size} />
    </span>
  );
}

/** 防詐 AI 助理的名字與頭像：取自「燈塔銀行」——幫客戶在轉帳前照亮風險 */
export const AGENT_NAME = "小燈";

export function AgentAvatar({ size = "md", className }: { size?: "sm" | "md" | "lg"; className?: string }) {
  const box = { sm: "w-7 h-7", md: "w-10 h-10", lg: "w-14 h-14" }[size];
  const icon = { sm: 15, md: 20, lg: 28 }[size];
  return (
    <span
      className={cn(
        "relative grid place-items-center shrink-0 rounded-full bg-linear-to-br from-blue-600 to-sky-400 text-white ring-2 ring-white shadow-md shadow-blue-500/30",
        box,
        className,
      )}
    >
      <Lighthouse size={icon} strokeWidth={2.2} />
      {/* 亮燈的小光點 */}
      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 ring-2 ring-white" />
    </span>
  );
}

/** 小燈的發言：頭像＋名字＋一段話 */
export function AgentSays({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start gap-3", className)}>
      <AgentAvatar />
      <div className="min-w-0">
        <div className="text-[13px] font-semibold text-blue-700">
          {AGENT_NAME}<span className="text-neutral-500 font-medium"> · 防詐 AI 助理</span>
        </div>
        <div className="mt-1 rounded-2xl rounded-tl-md bg-white border border-blue-100 shadow-sm px-4 py-3 text-[15px] text-neutral-800 leading-relaxed">{children}</div>
      </div>
    </div>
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
