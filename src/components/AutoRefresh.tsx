"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 定時重新抓取 Server Component 資料（後台佇列即時更新用） */
export default function AutoRefresh({ ms = 5000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}
