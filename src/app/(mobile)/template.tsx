// 登入頁 ↔ App 之間切換時淡入（App 內部頁面的切換由 (app)/template.tsx 處理）
export default function MobileTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter flex-1 flex flex-col min-h-0">{children}</div>;
}
