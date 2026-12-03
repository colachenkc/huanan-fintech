// 桌機 Demo 左側欄：防詐流程圖（給觀眾看，螢幕錄影也會錄到；操作步驟見 README「Demo 流程」）
// 和右側「小燈幕後看板」同樣的玻璃卡片樣式，內部用點狀格線襯底
import { ArrowUpRight, LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { Wordmark } from "@/components/bank-ui";
import FlowDiagram from "./FlowDiagram";

export default function DemoGuide() {
  return (
    <div className="relative h-full flex flex-col rounded-[28px] bg-white/60 backdrop-blur-xl border border-white shadow-xl shadow-blue-900/5 p-5 overflow-hidden">
      {/* 點狀格線 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{ backgroundImage: "radial-gradient(circle, rgba(148,163,184,0.35) 1.1px, transparent 1.2px)", backgroundSize: "18px 18px" }}
      />
      <div className="relative flex items-end justify-between">
        <Wordmark size="md" />
        <span className="text-[11px] font-bold tracking-widest text-blue-600 pb-1">防詐流程</span>
      </div>
      <p className="relative hidden [@media(min-height:860px)]:block text-[13px] text-neutral-600 mt-3 leading-relaxed">
        客戶照常轉帳，小燈在幕後一路把關；
        <br />
        客戶操作到哪一步，這裡就亮到哪一步。
      </p>

      <div className="relative mt-3 flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden -mx-1 px-1">
        <FlowDiagram />
      </div>

      <div className="relative pt-3 flex gap-2 shrink-0">
        <a href="/admin" target="_blank" rel="noreferrer" className="ink-button inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold">
          <LayoutDashboard size={15} /> 審核後台 <ArrowUpRight size={13} />
        </a>
        <Link href="/intro" className="inline-flex items-center rounded-xl px-3 py-2 text-[13px] font-bold border border-neutral-300 bg-white/80 hover:bg-white">
          產品介紹
        </Link>
      </div>
    </div>
  );
}
