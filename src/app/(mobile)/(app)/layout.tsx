import { LogOut } from "lucide-react";
import TabBar from "@/components/TabBar";
import { requireUser } from "@/server/auth";
import { logoutAction } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      {/* 頁首：不放橫條，左上角只顯示客戶名字，右側小小的登出鈕 */}
      <header className="shrink-0 px-5 pt-5 sm:pt-9 flex items-center gap-2.5">
        <span className="grid place-items-center w-9 h-9 rounded-full bg-linear-to-br from-blue-600 to-sky-400 text-white text-[15px] font-bold shadow-sm shadow-blue-500/30">
          {user.name.slice(0, 1)}
        </span>
        <span className="text-[17px] font-bold tracking-tight text-neutral-900">{user.name}</span>
        <form action={logoutAction} className="ml-auto">
          <button aria-label="登出" className="grid place-items-center w-9 h-9 rounded-full bg-white/70 border border-white text-neutral-600 shadow-sm hover:text-neutral-900">
            <LogOut size={16} />
          </button>
        </form>
      </header>
      <main className="flex-1 overflow-y-auto">{children}</main>
      <TabBar />
    </>
  );
}
