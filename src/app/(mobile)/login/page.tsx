import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
import { DEMO_PASSWORD, DEMO_USERS } from "@/server/seed";
import { resetAction } from "./actions";
import LoginForm from "./LoginForm";

export default async function LoginPage(props: PageProps<"/login">) {
  if (await currentUser()) redirect("/");
  const { reset } = await props.searchParams;

  return (
    <div className="flex-1 flex flex-col overflow-y-auto">
      <div className="brand-gradient text-white px-6 pt-14 pb-10 rounded-b-[2rem]">
        <div className="text-3xl mb-2">🏦</div>
        <h1 className="text-2xl font-semibold">安心銀行</h1>
        <p className="text-sm text-white/80 mt-1">行動網銀（模擬平台）</p>
        <Link href="/intro" className="inline-block mt-3 text-xs bg-white/20 rounded-full px-3 py-1 hover:bg-white/30">
          產品介紹 ›
        </Link>
      </div>
      <div className="px-6 -mt-5 flex-1 flex flex-col">
        <LoginForm users={DEMO_USERS} password={DEMO_PASSWORD} />
        <div className="mt-auto py-6 text-center">
          {reset && <p className="text-xs text-emerald-700 mb-2">已重置 Demo 資料</p>}
          <form action={resetAction}>
            <button className="text-xs text-slate-400 underline">重置 Demo 資料</button>
          </form>
        </div>
      </div>
    </div>
  );
}
