import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** 合併 Tailwind class（shadcn 慣例） */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** ISO 時間 → 台灣日期（YYYY-MM-DD）。不能直接 slice(0, 10)，那是 UTC 日期，台灣凌晨 0–8 點會差一天 */
export function taipeiDate(iso: string) {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
}
