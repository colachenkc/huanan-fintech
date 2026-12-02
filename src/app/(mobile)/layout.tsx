import DemoGuide from "@/components/demo/DemoGuide";
import LivePanel from "@/components/demo/LivePanel";
import { LightStreaks } from "@/components/ui/light-streaks";

// 客戶端 App：
// - 手機：直接全螢幕
// - 桌機：顯示成手機外框（細黑邊、瀏海、側邊按鍵）
// - 寬螢幕（≥1280px，Demo 投影用）：左邊 Demo 小抄、右邊「小燈幕後看板」即時顯示判斷過程
const FRAME_H = "sm:h-[min(820px,calc(100dvh-4rem))]";

export default function MobileLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen flex justify-center items-center gap-10 sm:py-8 xl:px-8 bg-[#f4f6fa] xl:bg-[radial-gradient(60%_50%_at_50%_0%,#dbeafe_0%,transparent_70%),#f4f6fa]">
      <aside className={`hidden xl:block w-[320px] shrink-0 ${FRAME_H}`}>
        <DemoGuide />
      </aside>

      <div className="relative shrink-0">
        {/* 側邊按鍵（只在桌機的手機外框顯示）：左側音量鍵兩顆、右側電源鍵 */}
        <span aria-hidden className="hidden sm:block absolute -left-[7px] top-[150px] w-[5px] h-[54px] rounded-l-md bg-neutral-900" />
        <span aria-hidden className="hidden sm:block absolute -left-[7px] top-[218px] w-[5px] h-[54px] rounded-l-md bg-neutral-900" />
        <span aria-hidden className="hidden sm:block absolute -right-[7px] top-[160px] w-[5px] h-[96px] rounded-r-md bg-neutral-900" />

        <div
          className={`relative w-screen sm:w-[400px] h-dvh ${FRAME_H} app-backdrop sm:rounded-[3.25rem] sm:border-[5px] sm:border-neutral-900 sm:shadow-[0_24px_60px_-12px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col`}
        >
          {/* 瀏海 */}
          <span aria-hidden className="hidden sm:block absolute top-0 left-1/2 -translate-x-1/2 z-30 w-[132px] h-[18px] rounded-b-[14px] bg-neutral-900" />
          <LightStreaks />
          <div className="relative z-10 flex-1 flex flex-col min-h-0">{children}</div>
        </div>
      </div>

      <aside className={`hidden xl:block w-[380px] shrink-0 ${FRAME_H}`}>
        <LivePanel />
      </aside>
    </div>
  );
}
