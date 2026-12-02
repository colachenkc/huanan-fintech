import type { Metadata } from "next";
import { HeroFinancial } from "@/components/ui/hero-financial";

export const metadata: Metadata = {
  title: "燈塔銀行｜轉帳防詐守門員",
  description: "結合客戶交易習慣與 AI 對話判讀，在轉帳當下攔下詐騙。",
};

export default function IntroPage() {
  return <HeroFinancial />;
}
