import { redirect } from "next/navigation";
import { Logo } from "@/components/bank-ui";
import { DEMO_PASSWORD, DEMO_STAFF } from "@/server/seed";
import { currentStaff } from "@/server/staff-auth";
import StaffLoginForm from "./StaffLoginForm";

export default async function StaffLoginPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <div className="min-h-screen glass-backdrop flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <Logo className="mb-6" />
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-neutral-900">交易風控後台</h1>
        <p className="text-[15px] text-neutral-500 mt-1 mb-6">內部人員專用</p>
        <StaffLoginForm username={DEMO_STAFF.username} password={DEMO_PASSWORD} />
      </div>
    </div>
  );
}
