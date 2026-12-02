// 後台登入頁 ↔ 後台之間切換時淡入
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
