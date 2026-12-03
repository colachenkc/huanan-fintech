"use client";

// 桌機 Demo 的即時資料（/api/live）：左側流程圖與右側「小燈幕後看板」共用同一個輪詢，不重複發請求
import { useSyncExternalStore } from "react";
import type { LiveSnapshot } from "@/server/live";

export type LiveData = LiveSnapshot & { user: { name: string; age: number } | null };

let data: LiveData | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

async function load() {
  // 只在寬螢幕顯示；手機或分頁在背景時不輪詢
  if (document.hidden || !window.matchMedia("(min-width: 1280px)").matches) return;
  try {
    const res = await fetch("/api/live", { cache: "no-store" });
    if (!res.ok) return;
    data = await res.json();
    for (const l of listeners) l();
  } catch {
    // 網路暫時不穩就等下一次
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    load();
    timer = setInterval(load, 1500);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useLive(): LiveData | null {
  return useSyncExternalStore(
    subscribe,
    () => data,
    () => null,
  );
}
