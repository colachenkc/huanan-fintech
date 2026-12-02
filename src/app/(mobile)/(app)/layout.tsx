import TabBar from "@/components/TabBar";
import { requireUser } from "@/server/auth";
import { logoutAction } from "../login/actions";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await requireUser();
  return (
    <>
      <header className="shrink-0 brand-gradient-flat text-white px-5 pt-8 pb-3 flex items-center">
        <span className="font-semibold">🏦 安心銀行</span>
        <span className="ml-auto text-xs text-white/80">{user.name}</span>
        <form action={logoutAction}>
          <button className="ml-3 text-xs bg-white/15 rounded-full px-3 py-1">登出</button>
        </form>
      </header>
      <main className="flex-1 overflow-y-auto">{children}</main>
      <TabBar />
    </>
  );
}
