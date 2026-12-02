import { redirect } from "next/navigation";
import { DEMO_PASSWORD, DEMO_STAFF } from "@/server/seed";
import { currentStaff } from "@/server/staff-auth";
import StaffLoginForm from "./StaffLoginForm";

export default async function StaffLoginPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <div className="min-h-screen glass-backdrop flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-xl font-semibold mb-1">安心銀行 交易風控後台</h1>
        <p className="text-sm text-slate-500 mb-6">內部人員專用</p>
        <StaffLoginForm username={DEMO_STAFF.username} password={DEMO_PASSWORD} />
      </div>
    </div>
  );
}
