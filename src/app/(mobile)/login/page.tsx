import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, PillBadge } from "@/components/bank-ui";
import { currentUser } from "@/server/auth";
import { DEMO_PASSWORD, DEMO_USERS } from "@/server/seed";
import { resetAction } from "./actions";
import LoginForm from "./LoginForm";

export default async function LoginPage(props: PageProps<"/login">) {
  if (await currentUser()) redirect("/");
  const { reset } = await props.searchParams;

  return (
    <div className="flex-1 flex flex-col overflow-y-auto px-5">
      <header className="pt-5 sm:pt-9 flex items-center justify-between">
        <Logo size="sm" />
        <Link href="/intro" className="ink-button inline-flex items-center gap-0.5 rounded-xl pl-3 pr-2 py-2 text-[13px] font-bold">
          產品介紹 <ChevronRight size={16} />
        </Link>
      </header>

      <div className="pt-10 pb-7">
        <PillBadge tag="AI 防詐">行動網銀・模擬平台</PillBadge>
        <h1 className="text-[34px] leading-tight font-semibold tracking-tight text-neutral-900 mt-4">
          轉帳之前，
          <br />
          我們先幫您看一眼。
        </h1>
        <p className="text-[15px] text-neutral-500 mt-2 leading-relaxed">每一筆轉帳都會比對您的使用習慣，可疑時即時提醒。</p>
      </div>

      <LoginForm users={DEMO_USERS} password={DEMO_PASSWORD} />

      <div className="mt-auto py-6 text-center">
        {reset && <p className="text-sm font-medium text-emerald-700 mb-2">已重置 Demo 資料</p>}
        <form action={resetAction}>
          <button className="text-[13px] font-semibold text-neutral-500 underline underline-offset-4">重置 Demo 資料</button>
        </form>
      </div>
    </div>
  );
}
