import { LightStreaks } from "@/components/ui/light-streaks";

// 客戶端 App：桌機上顯示成手機外框，手機上直接全螢幕
export default function MobileLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen flex justify-center sm:py-6 bg-[#eef2f8]">
      <div className="relative w-full sm:w-[400px] h-dvh sm:h-[820px] app-backdrop sm:rounded-[2.75rem] sm:border-[10px] sm:border-neutral-900 sm:shadow-2xl overflow-hidden flex flex-col">
        <LightStreaks />
        <div className="relative z-10 flex-1 flex flex-col min-h-0">{children}</div>
      </div>
    </div>
  );
}
