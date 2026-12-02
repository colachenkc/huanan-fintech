import { LightStreaks } from "@/components/ui/light-streaks";

// 客戶端 App：桌機上顯示成手機外框（細黑邊、瀏海、側邊按鍵），手機上直接全螢幕
export default function MobileLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen flex justify-center items-center sm:py-8 bg-[#f4f6fa]">
      <div className="relative">
        {/* 側邊按鍵（只在桌機的手機外框顯示）：左側音量鍵兩顆、右側電源鍵 */}
        <span aria-hidden className="hidden sm:block absolute -left-[7px] top-[150px] w-[5px] h-[54px] rounded-l-md bg-neutral-900" />
        <span aria-hidden className="hidden sm:block absolute -left-[7px] top-[218px] w-[5px] h-[54px] rounded-l-md bg-neutral-900" />
        <span aria-hidden className="hidden sm:block absolute -right-[7px] top-[160px] w-[5px] h-[96px] rounded-r-md bg-neutral-900" />

        <div className="relative w-screen sm:w-[400px] h-dvh sm:h-[min(820px,calc(100dvh-4rem))] app-backdrop sm:rounded-[3.25rem] sm:border-[5px] sm:border-neutral-900 sm:shadow-[0_24px_60px_-12px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col">
          {/* 瀏海 */}
          <span aria-hidden className="hidden sm:block absolute top-0 left-1/2 -translate-x-1/2 z-30 w-[132px] h-[18px] rounded-b-[14px] bg-neutral-900" />
          <LightStreaks />
          <div className="relative z-10 flex-1 flex flex-col min-h-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
