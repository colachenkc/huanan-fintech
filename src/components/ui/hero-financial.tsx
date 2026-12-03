"use client";

// 產品介紹頁（改寫自 hero-financial 元件）：保留版面與視覺（淡藍背景、模糊光帶、玻璃頁首、依序淡入），內容換成燈塔銀行防詐系統
// 和原版不同：不載入外部背景圖（現場網路不穩也能顯示）、圖片換成我們自己的後台截圖、按鈕連到實際的 App 與後台
import {
  ArrowRight,
  BrainCircuit,
  ChevronRight,
  FileSearch,
  Gauge,
  Landmark,
  LibraryBig,
  Link2,
  Newspaper,
  Quote,
  RefreshCw,
  ScanText,
  ShieldCheck,
  Siren,
  UserCheck,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import React from "react";
import MotionDrawer from "@/components/ui/hero-financial-utils/motion-drawer";
import { TimelineAnimation } from "@/components/ui/hero-financial-utils/timeline-animation";
import { useMediaQuery } from "@/components/ui/hero-financial-utils/use-media-query";
import { LightStreaks } from "@/components/ui/light-streaks";
import { Logo, LogoMark } from "@/components/bank-ui";

const NAV = [
  { href: "#features", label: "功能" },
  { href: "#agent", label: "小燈技術" },
  { href: "#benchmark", label: "實測比較" },
  { href: "#how", label: "運作方式" },
  { href: "#sources", label: "知識庫來源" },
];

const INK_BUTTON =
  "bg-neutral-900 text-white px-3 py-3 flex gap-1 items-center rounded-xl font-bold text-sm hover:bg-black transition shadow-[inset_2px_2px_5px_0px_rgba(0,0,0,0.5),inset_-2px_-2px_6px_1px_rgba(80,78,78,0.5)]";

/** 捲動到畫面中時由下往上淡入（產品介紹頁各區塊與錨點導覽用） */
function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 28, filter: "blur(6px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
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
    title: "防詐助理「小燈」",
    text: "客戶分享 LINE 對話或截圖，AI 助理小燈比對詐騙手法知識庫，逐字指出可疑語句，並確認對話中的帳號是不是這次的收款帳號。",
  },
  {
    icon: UserCheck,
    title: "專員審核後台",
    text: "高風險交易暫停不扣款。小燈綜合金流、提問回答與對話證據給出處理建議和致電話術，專員一鍵放行、拒絕或確認詐騙。",
  },
];

/** 小燈判讀一段對話的流程（對應 src/server/fraud/analyze.ts） */
const PIPELINE = [
  { icon: ScanText, title: "讀取對話", text: "貼上文字、LINE 記錄檔，截圖先由模型辨識成文字" },
  { icon: LibraryBig, title: "檢索手法卡", text: "從知識庫找出最像的 5 張詐騙卡＋2 張正常情境卡" },
  { icon: BrainCircuit, title: "AI Agent 判讀", text: "比對手法卡，以固定格式輸出等級、手法與證據" },
  { icon: ShieldCheck, title: "逐項驗證", text: "證據要在原文找得到，帳號要和這筆轉帳比對" },
];

const AGENT_TRAITS = [
  {
    icon: LibraryBig,
    title: "知識庫檢索（RAG）",
    text: "手法卡涵蓋假投資、假檢警、解除分期等 13 類詐騙，另有「家人借錢、分帳、房租」等正常情境卡。判讀時同時參考兩種，正常對話不會被當成詐騙。",
  },
  {
    icon: RefreshCw,
    title: "每天同步 165 新手法",
    text: "每天讀取刑事局「165 打詐儀錶板」與「165 全民防騙網」的最新案例，小燈判斷是不是新手法、整理成手法卡草稿；與既有手法重複的自動略過，專員審核後才上架。",
  },
  {
    icon: Quote,
    title: "證據逐字驗證",
    text: "小燈列出的每一句可疑語句，系統都會回到原文逐字比對，找不到就刪掉。專員看到的證據一定真的出現在對話裡，不會憑空捏造。",
  },
  {
    icon: Link2,
    title: "帳號交叉比對",
    text: "從對話中抽出對方要求轉入的帳號，和這筆轉帳的收款帳號比對。對得上，代表「叫你轉錢的人」就是這個收款人，證據直接連到交易。",
  },
  {
    icon: Gauge,
    title: "回饋金流評分",
    text: "對話判定高風險、且提到這個收款帳戶，金流風險分數再加 40 分。小燈和金流評分互相補強，不靠單一訊號下判斷。",
  },
  {
    icon: Landmark,
    title: "可稽核、不中斷",
    text: "每次判讀都保存原文、參考了哪些手法卡與模型輸出，事後可以追查。模型連不上時自動改用規則判斷，服務不中斷。",
  },
];

// 實測比較：npm run eval:bench（testing100.md，2026/12/03）；詐騙判定 = 小燈判為中／高風險
const BENCH_DATE = "2026/12/03";
const BENCH = [
  { name: "小燈", note: "Claude Sonnet 5.5＋防詐 Agent 推理框架", accuracy: 99, caught: 49, falseAlarm: 1, ours: true },
  { name: "直接問 Claude", note: "Sonnet 5.5，問「這是詐騙嗎」", accuracy: 90, caught: 49, falseAlarm: 10 },
  { name: "直接問 GPT", note: "GPT-5-mini，問「這是詐騙嗎」", accuracy: 83, caught: 49, falseAlarm: 17 },
  { name: "Cofacts 真的假的", note: "比對已查核訊息資料庫", accuracy: 53, caught: 8, falseAlarm: 6 },
];
const BENCH_SCAM = 49;
const BENCH_NORMAL = 51;
// 題 012：真實的銀行轉帳通知
const BENCH_EXAMPLE = {
  text: "【國泰世華銀行】提醒您，您帳號後五碼 88991 於 12/03 轉帳支出新台幣 15,800 元⋯若非本人操作，請立即致電客服。",
  plain: "這很可能是詐騙簡訊⋯以不明的轉帳支出製造恐慌，誘使您撥打訊息中提供的「客服」電話。",
  ours: "只是銀行的轉帳支出通知，沒有要求轉帳、點擊連結、提供 OTP 或帳密，也沒有急迫施壓。",
};

const STEPS = [
  { n: "01", title: "轉帳當下評分與關懷提問", text: "按下「下一步」就計算風險；有風險時小燈在驗證碼頁問 3 個問題，例如「有人在電話上教您操作嗎？」，回答可疑就暫停。" },
  { n: "02", title: "客戶分享對話", text: "「有人叫您轉這筆錢嗎？」客戶上傳對話，小燈在 10 秒內判讀手法並附上證據。" },
  { n: "03", title: "專員確認處置", text: "小燈整合所有證據給出建議與致電話術；確認詐騙的收款帳戶會列入警示名單，之後所有客戶都無法轉入。" },
];

// 知識庫來源：小燈判讀對話時檢索的手法卡，都整理自這些公開資料
const SOURCES = [
  {
    icon: Siren,
    org: "內政部警政署刑事警察局",
    name: "165 打詐儀錶板・受騙案例",
    scale: "2024/11 上線以來約 270 則",
    text: "每則都有被害人自述、刑事局的手法分析與預防方法，是最貼近真實對話的素材。",
    href: "https://165dashboard.tw/",
  },
  {
    icon: Newspaper,
    org: "內政部警政署",
    name: "165 全民防騙網",
    scale: "近 3 年約 50 篇",
    text: "「常見詐騙手法」與「新聞快訊」，補上新興手法的官方說明與警示。",
    href: "https://165.npa.gov.tw/",
  },
  {
    icon: Landmark,
    org: "政府資料開放平臺",
    name: "165 詐騙闢謠專區",
    scale: "開放資料 CSV",
    text: "警政署公開的闢謠與宣導資料，作為備用來源。",
    href: "https://data.gov.tw/dataset/38262",
  },
  {
    icon: UserCheck,
    org: "銀行內部",
    name: "專員匯入與審核結果",
    scale: "隨時新增",
    text: "專員貼上新聞稿、媒體報導或客戶回報的新手法；審核確認的詐騙帳戶列入警示名單。",
  },
];

const SOURCE_FLOW = ["每天自動讀取", "小燈判斷是否為新手法（比對既有卡片）", "專員審核後上架", "判讀對話時檢索最相似的手法卡"];

/** LINE 對話裡被小燈標出來的句子 */
const LINE_CHAT: { from: "them" | "me"; text: string; flag?: string }[] = [
  { from: "them", text: "您的帳戶涉及洗錢案，已列為共犯", flag: "冒充檢警" },
  { from: "them", text: "偵查不公開，不能告訴任何人", flag: "要求保密" },
  { from: "me", text: "我該怎麼辦？" },
  { from: "them", text: "把存款轉到監管帳戶，查清後退還", flag: "監管帳戶" },
];

/** 主視覺手機裡的畫面（設計稿，不是真實截圖）：轉帳摘要 → 小燈提問 → 小燈偵測的 LINE 對話紀錄 */
function PhoneScreen() {
  return (
    <div className="relative h-[588px] bg-linear-to-b from-blue-50 via-[#f4f7fc] to-white px-3 pt-8 pb-4 text-left font-sans">
      {/* 頂部：使用者與轉帳摘要 */}
      <div className="flex items-center gap-2">
        <span className="grid place-items-center size-8 rounded-full bg-linear-to-br from-blue-600 to-sky-400 text-white text-[11px] font-bold">劉</span>
        <span className="text-[14px] font-semibold text-neutral-900">轉帳確認</span>
        <span className="ml-auto text-[11px] font-semibold rounded-full bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-px">小燈守護中</span>
      </div>
      <div className="mt-2.5 rounded-2xl bg-white border border-white shadow-sm px-3 py-2.5">
        <div className="text-[11px] text-neutral-500">轉給 台新銀行 812-0013••••1357</div>
        <div className="text-[26px] font-semibold tracking-tight text-neutral-900 leading-tight">NT$ 30,000</div>
        <div className="mt-1 flex gap-1">
          {["第一次轉給此帳戶", "金額高於平常"].map((t) => (
            <span key={t} className="text-[12px] rounded-full bg-neutral-100 text-neutral-600 px-1.5 py-px">
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* 小燈提問 */}
      <div className="mt-2.5 rounded-2xl bg-white border border-white shadow-sm px-3 py-2.5">
        <div className="flex items-center gap-1.5">
          <LogoMark px={24} />
          <span className="text-[13px] font-semibold text-neutral-900">小燈想跟您確認一下</span>
        </div>
        <div className="text-[12px] text-neutral-700 mt-1.5">您和收款人熟嗎？</div>
        <div className="mt-1 flex flex-wrap gap-1">
          <span className="text-[11px] rounded-lg border border-neutral-200 px-1.5 py-0.5 text-neutral-500">很熟</span>
          <span className="text-[11px] rounded-lg border border-blue-400 bg-blue-50 px-1.5 py-0.5 font-semibold text-blue-700">不太熟，網路上認識</span>
          <span className="text-[11px] rounded-lg border border-neutral-200 px-1.5 py-0.5 text-neutral-500">不認識</span>
        </div>
      </div>

      {/* 小燈偵測的 LINE 對話紀錄 */}
      <div className="mt-2.5 rounded-2xl bg-white border border-white shadow-sm overflow-hidden">
        <div className="flex items-center gap-1.5 bg-[#06C755] px-3 py-1.5 text-white">
          <span className="grid place-items-center size-4 rounded-[5px] bg-white text-[#06C755] text-[7px] font-black leading-none">LINE</span>
          <span className="text-[12px] font-semibold">王檢察官</span>
          <span className="ml-auto text-[12px] font-semibold rounded-full bg-white/20 px-1.5 py-px">小燈偵測中</span>
        </div>
        <div className="bg-[#8cabd9]/25 px-2.5 py-2.5 space-y-2">
          {LINE_CHAT.map((m) =>
            m.from === "me" ? (
              <div key={m.text} className="flex justify-end">
                <span className="max-w-[75%] rounded-xl rounded-tr-sm bg-[#85E249] px-2 py-1 text-[11px] text-neutral-900">{m.text}</span>
              </div>
            ) : (
              <div key={m.text} className="flex flex-col items-start">
                <span className="max-w-[86%] rounded-xl rounded-tl-sm bg-white px-2 py-1 text-[11px] text-neutral-900 ring-1 ring-red-300">
                  <span className="bg-red-100/80 decoration-red-400 underline decoration-wavy underline-offset-2">{m.text}</span>
                </span>
                {m.flag && <span className="mt-0.5 ml-1 text-[9.5px] font-semibold text-red-600">⚠ {m.flag}</span>}
              </div>
            ),
          )}
        </div>
        <div className="flex items-center gap-1.5 border-t border-red-100 bg-red-50 px-3 py-1.5">
          <span className="text-[11px] font-semibold rounded-full bg-red-600 text-white px-1.5 py-px">高風險</span>
          <span className="text-[11px] font-semibold text-red-800">假檢警詐騙・3 句已核對原文</span>
        </div>
      </div>

    </div>
  );
}

/** 主視覺：傾斜、緩緩浮動的手機；滑鼠移上去會轉正一點 */
function TiltedPhone() {
  return (
    <div className="relative [perspective:1800px] py-6 scale-[0.86] sm:scale-100 origin-top -mb-16 sm:mb-0">
      {/* 手機下方的藍色光暈 */}
      <div aria-hidden className="absolute left-1/2 top-[55%] -translate-x-1/2 -translate-y-1/2 w-[340px] h-[420px] rounded-full bg-blue-400/25 blur-3xl" />
      <motion.div
        className="relative [transform-style:preserve-3d]"
        initial={{ rotateY: -24, rotateX: 10, rotateZ: 5 }}
        animate={{ rotateY: -18, rotateX: 8, rotateZ: 4, y: [0, -12, 0] }}
        whileHover={{ rotateY: -6, rotateX: 3, rotateZ: 1 }}
        transition={{ y: { duration: 6, repeat: Infinity, ease: "easeInOut" }, default: { type: "spring", stiffness: 60, damping: 14 } }}
      >
        {/* 手機外框 */}
        <div className="relative w-[290px] rounded-[2.75rem] bg-neutral-900 p-[9px] shadow-[30px_40px_70px_-20px_rgba(30,58,138,0.45),0_0_0_1px_rgba(255,255,255,0.08)_inset]">
          <span aria-hidden className="absolute -left-[3px] top-[110px] w-[3px] h-[44px] rounded-l bg-neutral-800" />
          <span aria-hidden className="absolute -right-[3px] top-[130px] w-[3px] h-[70px] rounded-r bg-neutral-800" />
          <div className="relative overflow-hidden rounded-[2.2rem] bg-white">
            <PhoneScreen />
            <span aria-hidden className="absolute top-0 left-1/2 -translate-x-1/2 w-[96px] h-[22px] rounded-b-2xl bg-neutral-900" />
            {/* 玻璃反光 */}
            <span aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-tr from-transparent via-white/0 to-white/25" />
          </div>
        </div>

      </motion.div>
    </div>
  );
}

export const HeroFinancial = ({ kb }: { kb?: { cards: number; cases: number } }) => {
  const timelineRef = React.useRef<HTMLDivElement>(null);
  const isMobile = useMediaQuery("(max-width: 768px)");

  return (
    <div className="intro-page bg-[#f7f9fc] text-[#1e293b]">
      <section ref={timelineRef} className="min-h-screen relative overflow-hidden flex flex-col items-center pb-16">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(70%_50%_at_50%_0%,#dbeafe_0%,transparent_70%),radial-gradient(40%_40%_at_90%_30%,#e0e7ff_0%,transparent_70%)]" />
        <LightStreaks className="absolute top-0 left-0 z-1 pointer-events-none" />
        <TimelineAnimation
          timelineRef={timelineRef}
          animationNum={5}
          className="absolute top-0 left-0 w-full h-[600px] bg-linear-to-b from-blue-50 via-blue-100 to-transparent opacity-100 pointer-events-none"
        />

        {/* 頁首：手機版為抽屜選單 */}
        {isMobile ? (
          <div className="relative z-10 flex gap-3 items-center px-5 w-full pt-4">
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
            <Logo />
          </div>
        ) : (
          <header className="relative z-10 w-full max-w-6xl mx-auto px-5 md:px-10 mt-4">
            {/* 寬度和下方主標對齊；三欄：Logo｜置中的頁內導覽｜右側審核後台入口 */}
            <TimelineAnimation
              animationNum={1}
              timelineRef={timelineRef}
              className="bg-white/80 backdrop-blur-xl py-2.5 px-4 rounded-2xl border border-white shadow-sm grid grid-cols-[1fr_auto_1fr] items-center"
            >
              <Logo />
              <nav className="flex items-center gap-1 text-sm font-semibold text-neutral-500">
                {NAV.map((n) => (
                  <a key={n.href} href={n.href} className="px-3 py-1.5 rounded-lg hover:text-[#3b82f6] hover:bg-blue-50/70 transition">
                    {n.label}
                  </a>
                ))}
              </nav>
              <Link
                href="/admin"
                className="justify-self-end flex items-center gap-1.5 rounded-lg border border-blue-100 bg-white/80 px-3 py-1.5 text-sm font-semibold text-neutral-700 hover:border-blue-200 hover:text-[#3b82f6] transition"
              >
                <FileSearch size={15} /> 審核後台
              </Link>
            </TimelineAnimation>
          </header>
        )}

        {/* 主標：左側文字、右側傾斜的手機預覽 */}
        <div className="relative z-10 w-full max-w-6xl mx-auto px-5 md:px-10 pt-14 md:pt-20 grid lg:grid-cols-2 items-center gap-12 lg:gap-10">
          <div className="flex flex-col gap-6 text-center lg:text-left items-center lg:items-start">
            <TimelineAnimation
              animationNum={1}
              timelineRef={timelineRef}
              className="bg-white w-fit text-black px-1.5 py-1 rounded-full inline-flex items-center gap-2 shadow-lg shadow-blue-500/20 border-2 border-white"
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
              className="font-[family-name:var(--font-display),serif] text-[42px] sm:text-6xl xl:text-[76px] font-black tracking-[0.04em] text-neutral-900 leading-[1.2]"
            >
              <span className="whitespace-nowrap">讓詐騙先曝光</span>
              <br />
              <span className="whitespace-nowrap">讓轉帳再啟航</span>
            </TimelineAnimation>

            <TimelineAnimation
              as="p"
              animationNum={3}
              timelineRef={timelineRef}
              className="text-lg md:text-2xl text-neutral-500 font-medium leading-relaxed max-w-xl"
            >
              金流留下足跡，對話藏有線索。
              <br />
              讓小燈照亮這筆轉帳背後的風險。
            </TimelineAnimation>

            <div className="flex flex-wrap gap-4 justify-center lg:justify-start">
              <TimelineAnimation animationNum={4} timelineRef={timelineRef}>
                <Link href="/login" className="btn-aurora inline-block px-5 py-2.5 text-base md:px-7 md:py-3 md:text-xl">
                  體驗客戶 App
                </Link>
              </TimelineAnimation>
              <TimelineAnimation animationNum={5} timelineRef={timelineRef}>
                <Link href="/admin" className="btn-ember inline-block px-5 py-2.5 text-base md:px-7 md:py-3 md:text-xl">
                  銀行審核後台
                </Link>
              </TimelineAnimation>
            </div>
          </div>

          <TimelineAnimation animationNum={4} timelineRef={timelineRef} className="flex justify-center">
            <TiltedPhone />
          </TimelineAnimation>
        </div>
      </section>

      {/* 功能 */}
      <section id="features" className="scroll-mt-6 max-w-6xl mx-auto px-4 py-20">
        <Reveal>
          <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">三道防線，各自說得出理由</h2>
        </Reveal>
        <div className="grid md:grid-cols-3 gap-5 mt-12">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={i * 0.1} className="rounded-2xl bg-white/80 border border-white shadow-sm p-6">
              <span className="grid place-items-center w-11 h-11 rounded-xl bg-linear-to-br from-blue-500 to-blue-300 text-white">
                <f.icon size={22} />
              </span>
              <h3 className="text-lg font-semibold mt-4">{f.title}</h3>
              <p className="text-neutral-500 mt-2 leading-relaxed">{f.text}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 小燈的判斷技術 */}
      <section id="agent" className="scroll-mt-6 bg-white/60 border-y border-white">
        <div className="max-w-6xl mx-auto px-4 py-20">
          <Reveal className="text-center">
            <span className="inline-flex items-center gap-2 bg-white pl-1 pr-3 py-1 rounded-full shadow-lg shadow-blue-500/15 border-2 border-white text-sm font-medium">
              <LogoMark px={24} />
              防詐 AI 助理・小燈
            </span>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight mt-5">小燈怎麼判斷一段對話</h2>
            <p className="text-neutral-500 mt-3 max-w-2xl mx-auto leading-relaxed">
              不是把對話丟給模型就相信它的答案。小燈先查知識庫、再讓 AI Agent 判讀，最後由程式逐項驗證，每個結論都附得出證據。
            </p>
          </Reveal>

          {/* 判讀流程 */}
          <div className="grid md:grid-cols-4 gap-4 mt-12">
            {PIPELINE.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.12} className="relative rounded-2xl bg-white border border-blue-100 shadow-sm p-5">
                <div className="flex items-center gap-3">
                  <span className="grid place-items-center w-10 h-10 rounded-xl bg-blue-50 text-blue-600">
                    <p.icon size={20} />
                  </span>
                  <span className="text-xs font-bold text-blue-500 tracking-widest">STEP {i + 1}</span>
                </div>
                <h3 className="text-lg font-semibold mt-3">{p.title}</h3>
                <p className="text-sm text-neutral-500 mt-1.5 leading-relaxed">{p.text}</p>
                {i < PIPELINE.length - 1 && (
                  <ArrowRight className="hidden md:block absolute -right-[18px] top-1/2 -translate-y-1/2 z-10 text-blue-300" size={20} />
                )}
              </Reveal>
            ))}
          </div>

          {/* 技術特點 */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-10">
            {AGENT_TRAITS.map((t, i) => (
              <Reveal key={t.title} delay={(i % 3) * 0.1} className="rounded-2xl bg-white/80 border border-white shadow-sm p-6">
                <span className="grid place-items-center w-11 h-11 rounded-xl bg-linear-to-br from-blue-500 to-blue-300 text-white">
                  <t.icon size={22} />
                </span>
                <h3 className="text-lg font-semibold mt-4">{t.title}</h3>
                <p className="text-neutral-500 mt-2 leading-relaxed">{t.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 實測比較 */}
      <section id="benchmark" className="scroll-mt-6">
        <div className="max-w-6xl mx-auto px-4 py-20">
          <Reveal className="text-center">
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight">同一份題庫，實測比較</h2>
            <p className="text-neutral-500 mt-3 max-w-2xl mx-auto leading-relaxed">
              100 則繁體中文訊息：{BENCH_SCAM} 則詐騙，{BENCH_NORMAL} 則正常（扣款通知、繳費提醒、防詐宣導等容易誤判的訊息）。每個方法都只拿到訊息本身。
            </p>
          </Reveal>

          <div className="grid lg:grid-cols-[1.25fr_1fr] gap-6 mt-12 items-start">
            {/* 各方法成績 */}
            <Reveal className="rounded-2xl bg-white/80 border border-white shadow-sm p-5 md:p-7">
              <div className="hidden sm:grid grid-cols-[1fr_88px_88px] gap-3 text-xs text-neutral-500 pb-2 border-b border-neutral-100">
                <span>準確率</span>
                <span className="text-right">抓到詐騙</span>
                <span className="text-right">誤判正常</span>
              </div>
              <div className="divide-y divide-neutral-100">
                {BENCH.map((b, i) => (
                  <div key={b.name} className="py-4 sm:grid sm:grid-cols-[1fr_88px_88px] sm:gap-3 sm:items-center">
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2">
                        <span className={b.ours ? "font-semibold text-neutral-900" : "font-medium text-neutral-700"}>{b.name}</span>
                        <span className="text-xs text-neutral-400 truncate">{b.note}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-2">
                        <div className="h-2.5 flex-1 rounded-full bg-neutral-100 overflow-hidden">
                          <motion.div
                            className={b.ours ? "h-full rounded-full bg-linear-to-r from-blue-500 to-blue-400" : "h-full rounded-full bg-neutral-300"}
                            initial={{ width: 0 }}
                            whileInView={{ width: `${b.accuracy}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.9, delay: 0.15 + i * 0.1, ease: "easeOut" }}
                          />
                        </div>
                        <span className={`tabular-nums w-12 text-right font-semibold ${b.ours ? "text-blue-600 text-lg" : "text-neutral-600"}`}>{b.accuracy}%</span>
                      </div>
                    </div>
                    <div className="flex sm:contents gap-4 mt-2 sm:mt-0 text-sm tabular-nums">
                      <span className="sm:text-right text-neutral-700">
                        <span className="sm:hidden text-neutral-400 text-xs mr-1">抓到詐騙</span>
                        {b.caught}/{BENCH_SCAM}
                      </span>
                      <span className={`sm:text-right ${b.falseAlarm > 5 ? "text-red-600 font-semibold" : "text-neutral-700"}`}>
                        <span className="sm:hidden text-neutral-400 text-xs mr-1 font-normal">誤判正常</span>
                        {b.falseAlarm}/{BENCH_NORMAL}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Reveal>

            {/* 差在哪 */}
            <Reveal delay={0.1} className="rounded-2xl bg-white/80 border border-white shadow-sm p-5 md:p-7">
              <h3 className="text-lg font-semibold">差別不在模型，在推理框架</h3>
              <p className="text-sm text-neutral-500 mt-2 leading-relaxed">
                三個 AI 都抓到全部詐騙。直接問 AI 時，它寧可多喊幾次詐騙；但銀行如果這樣攔轉帳，正常的扣款通知也會被擋。小燈和直接問 Claude 用的是同一個模型，但多了一層防詐推理框架：先追「錢要流向哪裡、為什麼」，再逐句核對證據，誤判從 10 則降到 1 則。
              </p>
              <div className="mt-5 rounded-xl bg-neutral-50 border border-neutral-100 p-4 text-sm text-neutral-700 leading-relaxed">
                <div className="text-xs text-neutral-400 mb-1">正常訊息・銀行轉帳通知</div>
                {BENCH_EXAMPLE.text}
              </div>
              <div className="mt-3 space-y-2.5 text-sm leading-relaxed">
                <div className="rounded-xl border border-red-100 bg-red-50/60 p-3">
                  <span className="text-xs font-semibold text-red-600">直接問 Claude → 詐騙</span>
                  <p className="text-neutral-600 mt-1">{BENCH_EXAMPLE.plain}</p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3">
                  <span className="text-xs font-semibold text-emerald-700">小燈 → 正常</span>
                  <p className="text-neutral-600 mt-1">{BENCH_EXAMPLE.ours}</p>
                </div>
              </div>
            </Reveal>
          </div>

          <Reveal>
            <p className="text-xs text-neutral-400 mt-6 leading-relaxed max-w-4xl mx-auto text-center">
              測試日期 {BENCH_DATE}。小燈判為中或高風險即算攔下；Cofacts 有 75 則查無相似訊息，計為未攔下。Whoscall、趨勢科技防詐達人沒有公開 API，未列入。題數有限，數字僅供參考。
            </p>
          </Reveal>
        </div>
      </section>

      {/* 運作方式 */}
      <section id="how" className="scroll-mt-6 bg-white/60 border-y border-white">
        <div className="max-w-6xl mx-auto px-4 py-20">
          <Reveal>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">一筆可疑轉帳會發生什麼事</h2>
          </Reveal>
          <div className="grid md:grid-cols-3 gap-8 mt-12">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 0.12}>
                <div className="text-sm font-bold text-blue-500 tracking-widest">{s.n}</div>
                <h3 className="text-xl font-semibold mt-2">{s.title}</h3>
                <p className="text-neutral-500 mt-2 leading-relaxed">{s.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 知識庫來源 */}
      <section id="sources" className="scroll-mt-6">
        <div className="max-w-6xl mx-auto px-4 py-20">
          <Reveal>
            <h2 className="text-3xl md:text-4xl font-semibold tracking-tight text-center">知識庫來源</h2>
            <p className="text-center text-neutral-500 mt-3">小燈判讀對話時參考的手法卡，都整理自警政署公開的真實案例，而且每天更新。</p>
            {kb && kb.cards > 0 && (
              <p className="text-center text-sm mt-3">
                <span className="whitespace-nowrap">
                  目前知識庫：使用中手法卡 <b className="tabular-nums text-blue-600">{kb.cards}</b> 張
                </span>
                <span className="hidden sm:inline">・</span>
                <br className="sm:hidden" />
                <span className="whitespace-nowrap">
                  已整理真實案例 <b className="tabular-nums text-blue-600">{kb.cases}</b> 則
                </span>
              </p>
            )}
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12">
            {SOURCES.map((s, i) => {
              const body = (
                <>
                  <div className="flex items-center justify-between">
                    <s.icon size={22} className="text-blue-600" />
                    {s.href && <ArrowRight size={16} className="text-neutral-400 -rotate-45" />}
                  </div>
                  <div className="text-xs text-neutral-500 mt-4">{s.org}</div>
                  <div className="font-semibold mt-0.5">{s.name}</div>
                  <div className="text-sm font-semibold text-blue-600 mt-2">{s.scale}</div>
                  <p className="text-sm text-neutral-500 mt-2 leading-relaxed">{s.text}</p>
                </>
              );
              return (
                <Reveal key={s.name} delay={i * 0.1} className="rounded-2xl bg-white/80 border border-white shadow-sm p-6">
                  {s.href ? (
                    <a href={s.href} target="_blank" rel="noreferrer" className="block">
                      {body}
                    </a>
                  ) : (
                    body
                  )}
                </Reveal>
              );
            })}
          </div>
          <Reveal className="mt-10 flex flex-wrap justify-center items-center gap-2 text-sm">
            {SOURCE_FLOW.map((f, i) => (
              <React.Fragment key={f}>
                {i > 0 && <ChevronRight size={16} className="text-neutral-400" />}
                <span className="rounded-full bg-white border border-neutral-200 px-3 py-1.5 text-neutral-700">{f}</span>
              </React.Fragment>
            ))}
          </Reveal>
          <Reveal className="flex justify-center gap-4 mt-14">
            <Link href="/login" className={INK_BUTTON}>
              開始 Demo <ChevronRight size={20} />
            </Link>
            <Link href="/admin" className="flex items-center gap-1 px-4 rounded-xl border border-neutral-300 bg-white/80 text-sm font-bold hover:bg-white">
              <FileSearch size={16} /> 審核後台
            </Link>
          </Reveal>
        </div>
      </section>

      <footer className="text-center text-xs text-neutral-400 py-10">燈塔銀行為虛構銀行，所有人名、帳號與交易皆為模擬資料。</footer>
    </div>
  );
};

export default HeroFinancial;
