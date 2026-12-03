"use client";

import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { importAction, syncAllAction, syncNowAction } from "./actions";

/**
 * 「立即同步 165」：下載最新資料並整理 3 則（約 30 秒）
 * 「全部整理」：在背景整理所有待處理的項目（第一次匯入歷史案例用），整理期間頁面每 5 秒自動更新
 */
export function SyncButton({ syncing, waiting }: { syncing: boolean; waiting: number }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (!syncing) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [syncing, router]);

  if (syncing)
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
        <Loader2 size={14} className="animate-spin" /> 小燈正在整理{waiting > 0 ? `，剩 ${waiting} 則` : "…"}
      </span>
    );
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          disabled={pending}
          onClick={() => start(async () => setMsg(await syncAllAction()))}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold border border-neutral-300 bg-white hover:bg-neutral-50 disabled:opacity-60"
        >
          <Sparkles size={14} /> 全部整理{waiting > 0 ? `（${waiting} 則）` : ""}
        </button>
        <button
          disabled={pending}
          onClick={() => start(async () => setMsg(await syncNowAction()))}
          className="ink-button inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-60"
        >
          <RefreshCw size={14} className={pending ? "animate-spin" : ""} />
          {pending ? "處理中…" : "立即同步 165"}
        </button>
      </div>
      {msg && <p className="text-xs text-neutral-600 max-w-xs text-right">{msg}</p>}
    </div>
  );
}

/** 專員貼上 165 新聞、新聞稿或客戶回報的案例 → AI 整理成手法卡草稿 */
export function ImportForm() {
  const [res, action, pending] = useActionState(importAction, null);
  const ok = res?.startsWith("OK:");
  return (
    <form action={action} className="space-y-2.5">
      <input name="title" placeholder="標題（例：假冒電信客服退費詐騙）" className="field text-sm!" />
      <textarea name="content" rows={6} placeholder="貼上 165 宣導、新聞內容或客戶回報的詐騙過程…" className="field text-sm! resize-y" />
      <input name="url" placeholder="來源網址（選填）" className="field text-sm!" />
      {res && <p className={`text-sm ${ok ? "text-emerald-700" : "text-red-600"}`}>{ok ? res.slice(3) : res}</p>}
      <button disabled={pending} className="w-full btn-primary rounded-lg py-2.5 text-sm inline-flex items-center justify-center gap-1.5 disabled:opacity-60">
        <Sparkles size={15} />
        {pending ? "小燈整理中，約 10 秒…" : "交給小燈整理成手法卡"}
      </button>
    </form>
  );
}
