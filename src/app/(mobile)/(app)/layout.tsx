import { LogOut } from "lucide-react";
import { Logo } from "@/components/bank-ui";
import TabBar from "@/components/TabBar";
import { requireUser } from "@/server/auth";
import { logoutAction } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      {/* 浮動頁首：白色毛玻璃膠囊（同產品介紹頁） */}
      <header className="shrink-0 px-4 pt-4 sm:pt-8">
        <div className="h-14 pl-3 pr-2 flex items-center gap-2 rounded-2xl bg-white/80 backdrop-blur-xl border border-white shadow-sm">
          <Logo size="sm" />
          <span className="ml-auto text-sm font-medium text-neutral-600">{user.name}</span>
          <form action={logoutAction}>
            <button aria-label="登出" className="ink-button grid place-items-center w-9 h-9 rounded-xl">
              <LogOut size={16} />
            </button>
          </form>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto">{children}</main>
      <TabBar />
    </>
  );
}
