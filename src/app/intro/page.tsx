import type { Metadata } from "next";
import { Noto_Serif_TC } from "next/font/google";
import { connection } from "next/server";
import { HeroFinancial } from "@/components/ui/hero-financial";
import { db } from "@/server/db";

export const metadata: Metadata = {
  title: "燈塔銀行｜轉帳防詐守門員",
  description: "結合客戶交易習慣與 AI 對話判讀，在轉帳當下攔下詐騙。",
};

// 主標題用的襯線字（思源宋體），只在介紹頁載入；中文字型很大，不預先載入
const display = Noto_Serif_TC({ variable: "--font-display", weight: ["900"], display: "swap", preload: false });

/** 知識庫目前的規模（使用中手法卡、已整理過的 165 真實案例） */
function knowledgeStats() {
  try {
    const n = (sql: string) => (db().prepare(sql).get() as { n: number }).n;
    return {
      cards: n("SELECT COUNT(*) AS n FROM scam_patterns WHERE status = 'active' AND kind = 'scam'"),
      cases: n("SELECT COUNT(*) AS n FROM intel_items WHERE status IN ('drafted', 'duplicate')"),
    };
  } catch {
    return undefined;
  }
}

export default async function IntroPage() {
  await connection(); // 每次請求都讀最新的知識庫規模（不要在 build 時就固定）
  return (
    <div className={display.variable}>
      <HeroFinancial kb={knowledgeStats()} />
    </div>
  );
}
