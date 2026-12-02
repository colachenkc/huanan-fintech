import type { Metadata } from "next";
import { Geist_Mono, Noto_Sans_TC, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// 英文與數字：Plus Jakarta Sans（金融產品常用、數字有質感）；中文：Noto Sans TC（思源黑體）
const latin = Plus_Jakarta_Sans({ variable: "--font-latin", subsets: ["latin"], weight: "variable", display: "swap" });
// 中文字型很大，不預先載入；Google Fonts 會依實際用到的字分段下載
const cjk = Noto_Sans_TC({ variable: "--font-cjk", weight: "variable", display: "swap", preload: false });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "安心銀行（模擬）",
  description: "黑客松用的模擬轉帳平台",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant" className={`${latin.variable} ${cjk.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
