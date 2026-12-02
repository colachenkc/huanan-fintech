// 客戶端 App：桌機上顯示成手機外框，手機上直接全螢幕
export default function MobileLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-screen flex justify-center sm:py-6">
      <div className="relative w-full sm:w-[400px] min-h-screen sm:min-h-[820px] sm:h-[820px] glass-backdrop sm:rounded-[2.5rem] sm:border-[10px] sm:border-slate-900 sm:shadow-2xl overflow-hidden flex flex-col">
        {children}
      </div>
    </div>
  );
}
