"use client";

// 風險分數卡：半圓儀表＋數字滾動動畫＋液態玻璃卡片（改寫自 financial-score-cards.tsx）
// 和原版不同：分數越高越危險（綠 → 黃 → 紅），等級由呼叫端依系統門檻決定，文字為中文
import type React from "react";
import { useEffect, useId, useRef } from "react";
import { cn } from "@/lib/utils";
import { CardContent, LiquidCard } from "./liquid-glass-card";

export type RiskLevel = "low" | "medium" | "high";

const LEVEL: Record<RiskLevel | "none", { label: string; stops: string[]; badge: string }> = {
  none: { label: "尚無資料", stops: ["hsl(220, 13%, 75%)", "hsl(220, 9%, 55%)"], badge: "bg-slate-100 text-slate-500" },
  low: {
    label: "低風險",
    stops: ["hsl(152, 60%, 75%)", "hsl(152, 60%, 50%)", "hsl(160, 84%, 32%)"],
    badge: "bg-emerald-100/80 text-emerald-700",
  },
  medium: {
    label: "中風險",
    stops: ["hsl(45, 95%, 75%)", "hsl(38, 92%, 55%)", "hsl(30, 90%, 45%)"],
    badge: "bg-amber-100/80 text-amber-800",
  },
  high: {
    label: "高風險",
    stops: ["hsl(25, 95%, 70%)", "hsl(0, 84%, 60%)", "hsl(350, 80%, 42%)"],
    badge: "bg-red-100/80 text-red-700",
  },
};

const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";


function HalfCircle({ value, max, stops, delay }: { value: number | null; max: number; stops: string[]; delay: number }) {
  const strokeRef = useRef<SVGCircleElement>(null);
  const gradId = `risk-grad-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const radius = 45;
  const half = Math.PI * radius;
  const target = value !== null ? Math.min(value / max, 1) * -half : 0;

  useEffect(() => {
    const duration = 1400;
    strokeRef.current?.animate(
      [{ strokeDashoffset: "0" }, { strokeDashoffset: "0", offset: 0.25 }, { strokeDashoffset: String(target) }],
      { duration, delay, easing: EASE, fill: "forwards" },
    );
  }, [target, delay]);

  return (
    // 圓從 3 點鐘方向順時針畫；只露出上半圓（viewBox 高度 50）。
    // dash 長度 = 半圈，offset 從 0（dash 在看不到的下半圈）移動到 -value×半圈，弧線就會從左邊長到右邊
    <svg className="block mx-auto w-full max-w-[220px] h-auto" viewBox="0 0 100 50" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          {stops.map((c, i) => (
            <stop key={i} offset={`${(100 / (stops.length - 1)) * i}%`} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <g fill="none" strokeWidth="10" transform="translate(50, 50.5)">
        <circle className="stroke-slate-400/20" r={radius} />
        <circle ref={strokeRef} stroke={`url(#${gradId})`} strokeDasharray={`${half} ${half}`} strokeDashoffset={0} r={radius} />
      </g>
    </svg>
  );
}

function Digits({ value, delay }: { value: number; delay: number }) {
  return (
    <span className="inline-flex overflow-hidden h-[1.15em] leading-none">
      {String(Math.round(value))
        .split("")
        .map((d, i) => (
          <span
            key={i}
            className="inline-block animate-in slide-in-from-bottom-full fill-mode-both"
            style={{ animationDelay: `${delay + 400 + i * 100}ms`, animationDuration: `${800 + i * 300}ms` }}
          >
            {d}
          </span>
        ))}
    </span>
  );
}

export interface RiskScoreCardProps {
  title: string;
  score: number | null; // 0–100；null 表示尚無資料
  level: RiskLevel | null;
  /** 顯示等級文字取代數字（給客戶看的畫面不顯示分數） */
  hideNumber?: boolean;
  caption?: React.ReactNode; // 分數下方的小字
  description?: React.ReactNode;
  children?: React.ReactNode; // 例如加減分明細
  className?: string;
  /** 多張卡片依序出現時的延遲（ms） */
  delay?: number;
}

export function RiskScoreCard({ title, score, level, hideNumber, caption, description, children, className, delay = 0 }: RiskScoreCardProps) {
  const L = LEVEL[level ?? "none"];
  const hasScore = score !== null && level !== null;
  return (
    <LiquidCard
      className={cn(
        "w-full bg-white/60 border-white/70 py-0 gap-0 animate-in fade-in slide-in-from-bottom-8 duration-700 fill-mode-both",
        // 原版的深色內陰影是為深色背景設計的，在淺色背景上會變成黑框；改成淺色的玻璃邊緣
        "shadow-[0_2px_6px_rgba(15,23,42,0.06),0_12px_32px_rgba(15,23,42,0.08),inset_1px_1px_0.5px_rgba(255,255,255,0.95),inset_-1px_-1px_0.5px_rgba(15,23,42,0.12),inset_0_0_10px_rgba(255,255,255,0.5)]",
        className,
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold truncate">{title}</h3>
          <span
            className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold animate-in fade-in fill-mode-both", L.badge)}
            style={{ animationDelay: `${delay + 800}ms` }}
          >
            {L.label}
          </span>
        </div>

        <div className="relative mt-3" role="img" aria-label={hasScore ? `${title}：${L.label}${hideNumber ? "" : `，${score} 分`}` : `${title}：尚無資料`}>
          <HalfCircle value={hasScore ? score : null} max={100} stops={L.stops} delay={delay} />
          <div className="absolute inset-x-0 bottom-0 text-center">
            {hasScore && !hideNumber ? (
              <div className="text-4xl font-semibold tabular-nums">
                <Digits value={score} delay={delay} />
              </div>
            ) : (
              <div className="text-2xl font-semibold">{hasScore ? L.label : "—"}</div>
            )}
            <div className="text-xs text-muted-foreground tracking-wide mt-0.5">
              {caption ?? (hasScore && !hideNumber ? "滿分 100，越高越危險" : "")}
            </div>
          </div>
        </div>

        {description && <div className="text-sm text-muted-foreground text-center mt-3">{description}</div>}
        {children && <div className="mt-4">{children}</div>}
      </CardContent>
    </LiquidCard>
  );
}
