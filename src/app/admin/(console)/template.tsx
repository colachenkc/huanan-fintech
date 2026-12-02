// 後台切換頁面（佇列 → 案件 → 警示帳戶）時由下往上淡入
export default function ConsoleTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
