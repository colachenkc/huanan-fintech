// 桌機 Demo 左側欄：品牌、Demo 小抄、連到後台與產品介紹（寬螢幕才顯示，手機上看不到）
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/bank-ui";

const SCENARIOS = [
  {
    tag: "關懷提問",
    title: "長輩被指導轉帳",
    steps: ["登入莊予睿（68 歲）", "轉帳 → 輸入其他帳號（新帳號）1 萬元", "小燈提問：選「投資」「有人教我」「只在網路上聯絡」"],
    result: "回答可疑 → 暫停審核",
  },
  {
    tag: "對話判讀",
    title: "分享可疑對話",
    steps: ["暫停後點「有人叫我轉帳」", "貼上投資老師、假檢警等對話或截圖"],
    result: "約 10 秒判讀手法並逐字指出證據",
  },
  {
    tag: "警示帳戶",
    title: "轉入已通報帳戶",
    steps: ["轉帳到 807-13572468000001"],
    result: "直接阻擋並提醒撥打 165",
  },
  {
    tag: "正常交易",
    title: "不打擾正常轉帳",
    steps: ["轉給女兒（約定帳號）5,000 元"],
    result: "低風險，直接成功",
  },
];

export default function DemoGuide() {
  return (
    <div className="flex flex-col h-full">
      <Wordmark size="lg" className="self-start" />
      <p className="text-[15px] text-neutral-600 mt-4 leading-relaxed">
        中間是客戶看到的 App，
        <br />
        右邊是小燈在幕後的即時判斷。
      </p>

      {/* 螢幕較矮時小抄可以捲動，下方按鈕一定看得到 */}
      <div className="mt-5 space-y-2.5 flex-1 min-h-0 overflow-y-auto -mx-2 px-2 pb-1">
        <div className="text-xs font-bold tracking-widest text-blue-600">DEMO 小抄</div>
        {SCENARIOS.map((s) => (
          <div key={s.title} className="rounded-2xl bg-white/80 border border-white shadow-sm p-3.5">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold rounded-full bg-blue-50 text-blue-700 px-2 py-0.5">{s.tag}</span>
              <span className="text-sm font-semibold text-neutral-900">{s.title}</span>
            </div>
            <ol className="mt-1.5 text-[13px] text-neutral-600 list-decimal pl-4 space-y-0.5">
              {s.steps.map((st) => (
                <li key={st}>{st}</li>
              ))}
            </ol>
            <div className="text-[13px] font-medium text-neutral-800 mt-1">→ {s.result}</div>
          </div>
        ))}
        <p className="text-xs text-neutral-500 px-1">Demo 帳號密碼皆為 demo1234</p>
      </div>

      <div className="pt-4 flex gap-2 shrink-0">
        <a href="/admin" target="_blank" rel="noreferrer" className="ink-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-bold">
          <LayoutDashboard size={16} /> 打開審核後台 <ArrowUpRight size={14} />
        </a>
        <Link href="/intro" className="inline-flex items-center rounded-xl px-3.5 py-2.5 text-sm font-bold border border-neutral-300 bg-white/80 hover:bg-white">
          產品介紹
        </Link>
      </div>
    </div>
  );
}
