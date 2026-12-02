// 每次切換頁面都會重新掛載（template 的特性），讓頁面內容由下往上淡入
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
