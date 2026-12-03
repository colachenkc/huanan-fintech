// 桌機 Demo 左側欄：給觀眾看的產品重點（螢幕錄影也會錄到，所以不放操作小抄；操作步驟見 README「Demo 流程」）
import { ArrowUpRight, LayoutDashboard, MessageSquareText, ShieldBan, HeartHandshake } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/bank-ui";

const LAYERS = [
  {
    icon: ShieldBan,
    title: "警示帳戶即時阻擋",
    body: "收款帳號已被通報，\n直接擋下並提醒撥打 165。",
  },
  {
    icon: HeartHandshake,
    title: "交易評分＋關懷提問",
    body: "比對使用習慣，有疑慮先關心幾句；\n回答可疑就暫停，交由專員確認。",
  },
  {
    icon: MessageSquareText,
    title: "對話判讀",
    body: "客戶分享聊天內容，小燈比對\n 165 詐騙知識庫，逐字指出證據。",
  },
];

// 知識庫的資料來源規模（詳見產品介紹頁「知識庫來源」）
const RESULTS = [
  { value: "270+", label: "165 受騙案例" },
  { value: "13 類", label: "詐騙手法" },
  { value: "每天", label: "自動更新" },
];

export default function DemoGuide() {
  return (
    <div className="flex flex-col h-full">
      <Wordmark size="lg" className="self-start" />
      <p className="text-[15px] text-neutral-600 mt-4 leading-relaxed">
        客戶照常轉帳，
        <br />
        小燈在幕後幫忙把關。
      </p>

      <div className="mt-6 flex-1 min-h-0 overflow-y-auto -mx-2 px-2 pb-1">
        <div className="text-xs font-bold tracking-widest text-blue-600">三道防線</div>
        <ol className="mt-2.5 space-y-2.5">
          {LAYERS.map((l, i) => (
            <li key={l.title} className="rounded-2xl bg-white/80 border border-white shadow-sm p-3.5 flex gap-3">
              <div className="shrink-0 size-9 rounded-xl bg-blue-50 text-blue-600 grid place-items-center">
                <l.icon size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-neutral-900">
                  <span className="text-blue-600 mr-1">{i + 1}</span>
                  {l.title}
                </div>
                <p className="text-[13px] text-neutral-600 mt-0.5 leading-relaxed whitespace-pre-line">{l.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5 text-xs font-bold tracking-widest text-blue-600">知識庫</div>
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {RESULTS.map((r) => (
            <div key={r.label} className="rounded-2xl bg-white/80 border border-white shadow-sm px-2 py-3 text-center">
              <div className="text-xl font-semibold tracking-tight bg-linear-to-br from-blue-600 to-blue-400 bg-clip-text text-transparent">{r.value}</div>
              <div className="text-[11px] text-neutral-500 mt-0.5">{r.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-4 flex gap-2 shrink-0">
        <a href="/admin" target="_blank" rel="noreferrer" className="ink-button inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-bold">
          <LayoutDashboard size={16} /> 審核後台 <ArrowUpRight size={14} />
        </a>
        <Link href="/intro" className="inline-flex items-center rounded-xl px-3.5 py-2.5 text-sm font-bold border border-neutral-300 bg-white/80 hover:bg-white">
          產品介紹
        </Link>
      </div>
    </div>
  );
}
