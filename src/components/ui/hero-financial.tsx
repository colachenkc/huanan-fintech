"use client";

// 產品介紹頁（改寫自 hero-financial 元件）：保留版面與視覺（淡藍背景、模糊光帶、玻璃頁首、依序淡入），內容換成安心銀行防詐系統
// 和原版不同：不載入外部背景圖（現場網路不穩也能顯示）、圖片換成我們自己的後台截圖、按鈕連到實際的 App 與後台
import { BrainCircuit, ChevronRight, FileSearch, Gauge, ShieldCheck, UserCheck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import React from "react";
import { EcommerceDash } from "@/components/ui/hero-financial-utils/assets-index";
import MotionDrawer from "@/components/ui/hero-financial-utils/motion-drawer";
import { TimelineAnimation } from "@/components/ui/hero-financial-utils/timeline-animation";
import { useMediaQuery } from "@/components/ui/hero-financial-utils/use-media-query";

const NAV = [
  { href: "#features", label: "功能" },
  { href: "#how", label: "運作方式" },
  { href: "#results", label: "測試成效" },
];

const INK_BUTTON =
  "bg-neutral-900 text-white px-3 py-3 flex gap-1 items-center rounded-xl font-bold text-sm hover:bg-black transition shadow-[inset_2px_2px_5px_0px_rgba(0,0,0,0.5),inset_-2px_-2px_6px_1px_rgba(80,78,78,0.5)]";

function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <span className="grid place-items-center w-8 h-8 rounded-lg bg-linear-to-br from-blue-500 to-blue-300 text-white shadow-sm">
        <ShieldCheck size={18} />
      </span>
      <span className="text-xl font-bold tracking-tight text-slate-900">安心銀行</span>
    </div>
  );
}

function LightStreaks() {
  return (
    <svg width="358" height="483" viewBox="0 0 358 483" className="absolute top-0 z-1 left-0 pointer-events-none" fill="none" aria-hidden="true">
      <g filter="url(#hero_blur_a)">
        <rect x="-86.9961" y="-33.114" width="72" height="541" rx="36" transform="rotate(-30.8182 -86.9961 -33.114)" fill="url(#hero_grad_a)" />
      </g>
      <g filter="url(#hero_blur_b)">
        <rect x="-17" y="-135.113" width="50.0937" height="541" rx="25.0469" transform="rotate(-30.8182 -17 -135.113)" fill="url(#hero_grad_b)" />
      </g>
      <defs>
        <filter id="hero_blur_a" x="-137.641" y="-120.646" width="440.285" height="602.787" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="32" />
        </filter>
        <filter id="hero_blur_b" x="-71.707" y="-215.486" width="429.598" height="599.69" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feFlood floodOpacity="0" result="BackgroundImageFix" />
          <feBlend mode="normal" in="SourceGraphic" in2="BackgroundImageFix" result="shape" />
          <feGaussianBlur stdDeviation="32" />
        </filter>
        <linearGradient id="hero_grad_a" x1="-50.9961" y1="-33.114" x2="-50.9961" y2="507.886" gradientUnits="userSpaceOnUse">
          <stop stopColor="#91bbfb" />
          <stop offset="1" stopColor="#E6F1FF" />
        </linearGradient>
        <linearGradient id="hero_grad_b" x1="8.04686" y1="-135.113" x2="8.04686" y2="405.887" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8dbafd" />
          <stop offset="1" stopColor="#c1d9f8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const FEATURES = [
  {
    icon: Gauge,
    title: "金流風險評分",
    text: "以客戶自己的轉帳習慣為基準：首次轉帳對象、金額暴增、深夜轉出大半存款、疑似人頭帳戶…每一分都說得出原因。",
  },
  {
    icon: BrainCircuit,
    title: "AI 對話判讀",
    text: "客戶分享 LINE 對話或截圖，AI 比對詐騙手法知識庫，逐字指出可疑語句，並確認對話中的帳號是不是這次的收款帳號。",
  },
  {
    icon: UserCheck,
    title: "專員審核後台",
    text: "高風險交易暫停不扣款，案件頁整理好分數明細、對話證據與客戶背景，專員一鍵放行、拒絕或確認詐騙。",
  },
];

const STEPS = [
  { n: "01", title: "轉帳當下評分", text: "按下「下一步」就計算風險；中風險在驗證碼頁提醒客戶，高風險驗證後暫停。" },
  { n: "02", title: "客戶分享對話", text: "「有人叫您轉這筆錢嗎？」客戶上傳對話，AI 在 10 秒內判讀手法並附上證據。" },
  { n: "03", title: "專員確認處置", text: "確認詐騙的收款帳戶會列入警示名單，之後所有客戶都無法轉入。" },
];

const RESULTS = [
  { value: "100%", label: "詐騙對話達到應有的風險等級", note: "18 段詐騙對話" },
  { value: "0%", label: "正常對話被誤判為中／高風險", note: "12 段正常對話，含 7 段容易誤判" },
  { value: "0%", label: "歷史正常轉帳被誤擋", note: "4 位客戶 6 個月交易回測" },
  { value: "≈7 秒", label: "AI 判讀一段對話", note: "AWS Bedrock・Claude Sonnet 5.5" },
];

export const HeroFinancial = () => {
  const timelineRef = React.useRef<HTMLDivElement>(null);
  const isMobile = useMediaQuery("(max-width: 768px)");

  return (
    <div className="bg-[#f7f9fc] text-[#1e293b]">
      <section ref={timelineRef} className="min-h-screen relative overflow-hidden flex flex-col items-center pb-16">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(70%_50%_at_50%_0%,#dbeafe_0%,transparent_70%),radial-gradient(40%_40%_at_90%_30%,#e0e7ff_0%,transparent_70%)]" />
        <LightStreaks />
        <TimelineAnimation
          timelineRef={timelineRef}
          animationNum={5}
          className="absolute top-0 left-0 w-full h-[600px] bg-linear-to-b from-blue-50 via-blue-100 to-transparent opacity-100 pointer-events-none"
        />

        {/* 頁首：手機版為抽屜選單 */}
        {isMobile ? (
          <div className="relative z-10 flex gap-4 justify-between items-center px-5 w-full pt-4">
            <MotionDrawer
              direction="left"
              width={280}
              clsBtnClassName="bg-neutral-800 text-white"
              contentClassName="bg-white border-r border-neutral-200 text-black"
              btnClassName="bg-white text-black relative w-fit p-2 rounded-full shadow-xs border border-neutral-200"
            >
              <nav className="space-y-4">
                <Logo />
                {NAV.map((n) => (
                  <a key={n.href} href={n.href} className="block p-2 hover:bg-neutral-100 rounded-sm">
                    {n.label}
                  </a>
                ))}
                <Link href="/admin" className="block p-2 hover:bg-neutral-100 rounded-sm">
                  銀行審核後台
                </Link>
              </nav>
            </MotionDrawer>
            <Link href="/login" className={INK_BUTTON}>
              開始 Demo <ChevronRight size={20} />
            </Link>
          </div>
        ) : (
          <header className="relative z-10 w-full max-w-7xl mx-auto p-2 mt-4">
            <TimelineAnimation
              animationNum={1}
              timelineRef={timelineRef}
              className="bg-white/80 backdrop-blur-xl p-2 pl-4 rounded-xl border border-white shadow-sm flex items-center justify-between"
            >
              <Logo />
              <nav className="flex items-center gap-10 text-sm font-semibold text-neutral-500">
                {NAV.map((n) => (
                  <a key={n.href} href={n.href} className="hover:text-[#3b82f6] transition">
                    {n.label}
                  </a>
                ))}
                <Link href="/admin" className="hover:text-[#3b82f6] transition">
                  審核後台
                </Link>
              </nav>
              <Link href="/login" className={INK_BUTTON}>
                開始 Demo <ChevronRight size={20} />
              </Link>
            </TimelineAnimation>
          </header>
        )}

        {/* 主標 */}
        <div className="relative z-10 text-center pt-20 md:pt-24 pb-12 px-4 flex flex-col gap-6">
          <TimelineAnimation
            animationNum={1}
            timelineRef={timelineRef}
            className="bg-white w-fit mx-auto text-black px-1.5 py-1 rounded-full inline-flex items-center gap-2 shadow-lg shadow-blue-500/20 border-2 border-white"
          >
            <span className="bg-linear-to-br from-blue-500 to-blue-300 text-white px-2 py-0.5 rounded-full text-xs font-medium tracking-widest whitespace-nowrap">
              AI for Trust & Safety
            </span>
            <span className="text-sm font-medium pr-1 whitespace-nowrap">
              <span className="hidden sm:inline">臺大 × 華南 </span>金融科技黑客松 2026
            </span>
          </TimelineAnimation>

          <TimelineAnimation
            as="h1"
            animationNum={2}
            timelineRef={timelineRef}
            className="text-4xl sm:text-6xl md:text-7xl font-semibold tracking-tight text-neutral-900 max-w-5xl leading-tight"
          >
            在錢轉出去之前，
            <br />
            先攔下詐騙。
          </TimelineAnimation>

          <TimelineAnimation
            as="p"
            animationNum={3}
            timelineRef={timelineRef}
            className="text-lg md:text-2xl text-neutral-500 font-medium max-w-3xl mx-auto leading-relaxed px-2"
          >
            結合客戶自己的交易習慣與 AI 對話判讀，在轉帳當下提醒、暫停可疑交易，並把證據整理給審核專員。
          </TimelineAnimation>

          <div className="flex flex-wrap gap-4 justify-center">
            <TimelineAnimation animationNum={4} timelineRef={timelineRef}>
              <Link
                href="/login"
                className="inline-block px-5 bg-linear-to-br from-blue-600 via-blue-500 to-blue-400 text-white text-lg md:text-xl rounded-lg shadow-sm transition py-2.5 border border-blue-300 hover:brightness-110"
              >
                體驗客戶 App
              </Link>
            </TimelineAnimation>
            <TimelineAnimation animationNum={5} timelineRef={timelineRef}>
              <Link
                href="/admin"
                className="inline-block px-5 bg-linear-to-br from-neutral-50 via-neutral-100 to-neutral-300 text-black text-lg md:text-xl rounded-lg shadow-sm transition py-2.5 border border-neutral-300 hover:brightness-105"
              >
                銀行審核後台
              </Link>
            </TimelineAnimation>
          </div>
        </div>

        {/* 後台截圖 */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-4">
          <TimelineAnimation animationNum={6} timelineRef={timelineRef} className="rounded-2xl bg-white/50 backdrop-blur-lg p-3 md:p-4 shadow-xl shadow-blue-900/5">
            <Image
              src={EcommerceDash.src}
              width={EcommerceDash.width}
              height={EcommerceDash.height}
              alt="安心銀行交易風控後台：審核佇列與風險分數"
              className="w-full h-auto rounded-xl border border-white"
              priority
            />
          </TimelineAnimation>
        </div>
      </section>

      {/* 功能 */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-20">
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">三道防線，各自說得出理由</h2>
        <div className="grid md:grid-cols-3 gap-5 mt-12">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-2xl bg-white/80 border border-white shadow-sm p-6">
              <span className="grid place-items-center w-11 h-11 rounded-xl bg-linear-to-br from-blue-500 to-blue-300 text-white">
                <f.icon size={22} />
              </span>
              <h3 className="text-lg font-semibold mt-4">{f.title}</h3>
              <p className="text-neutral-500 mt-2 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 運作方式 */}
      <section id="how" className="bg-white/60 border-y border-white">
        <div className="max-w-6xl mx-auto px-4 py-20">
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">一筆可疑轉帳會發生什麼事</h2>
          <div className="grid md:grid-cols-3 gap-8 mt-12">
            {STEPS.map((s) => (
              <div key={s.n}>
                <div className="text-sm font-bold text-blue-500 tracking-widest">{s.n}</div>
                <h3 className="text-xl font-semibold mt-2">{s.title}</h3>
                <p className="text-neutral-500 mt-2 leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 測試成效 */}
      <section id="results" className="max-w-6xl mx-auto px-4 py-20">
        <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">測試成效</h2>
        <p className="text-center text-neutral-500 mt-3">團隊自建的標註測試集與模擬交易資料，規模仍小，僅供參考。</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12">
          {RESULTS.map((r) => (
            <div key={r.label} className="rounded-2xl bg-white/80 border border-white shadow-sm p-6">
              <div className="text-4xl font-semibold tracking-tight bg-linear-to-br from-blue-600 to-blue-400 bg-clip-text text-transparent">{r.value}</div>
              <div className="font-medium mt-2">{r.label}</div>
              <div className="text-xs text-neutral-500 mt-1">{r.note}</div>
            </div>
          ))}
        </div>
        <div className="flex justify-center gap-4 mt-14">
          <Link href="/login" className={INK_BUTTON}>
            開始 Demo <ChevronRight size={20} />
          </Link>
          <Link href="/admin" className="flex items-center gap-1 px-4 rounded-xl border border-neutral-300 bg-white/80 text-sm font-bold hover:bg-white">
            <FileSearch size={16} /> 審核後台
          </Link>
        </div>
      </section>

      <footer className="text-center text-xs text-neutral-400 pb-10">安心銀行為虛構銀行，所有人名、帳號與交易皆為模擬資料。</footer>
    </div>
  );
};

export default HeroFinancial;
