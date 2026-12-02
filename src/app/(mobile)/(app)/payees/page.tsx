import Link from "next/link";
import { BANKS, bankName } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getPayees } from "@/server/queries";
import { deletePayeeAction } from "./actions";
import AddPayeeForm from "./AddPayeeForm";

export default async function PayeesPage() {
  const user = await requireUser();
  const payees = getPayees(user.id);
  return (
    <div className="p-4 space-y-4">
      <section className="bg-white rounded-2xl shadow-sm px-4 divide-y divide-slate-100">
        {payees.map((p) => (
          <div key={p.id} className="py-3 flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-sm flex items-center gap-2">
                <span className="font-medium">{p.nickname ?? p.name}</span>
                {p.nickname && <span className="text-slate-500">{p.name}</span>}
                {p.designated ? (
                  <span className="text-[10px] bg-brand text-white rounded px-1.5 py-0.5">約定</span>
                ) : (
                  <span className="text-[10px] bg-slate-100 text-slate-500 rounded px-1.5 py-0.5">常用</span>
                )}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {bankName(p.bank_code)} {p.bank_code}-{p.account_no}
              </div>
            </div>
            <Link href={`/transfer?payee=${p.id}`} className="text-xs text-brand border border-brand rounded-full px-3 py-1">轉帳</Link>
            {!p.designated && (
              <form action={deletePayeeAction.bind(null, p.id)}>
                <button className="text-xs text-slate-400">刪除</button>
              </form>
            )}
          </div>
        ))}
      </section>
      <p className="text-[11px] text-slate-500 px-1">
        「約定帳號」需臨櫃或線上身分驗證後設定，可享較高轉帳額度；App 新增的為「常用帳號」，適用非約定轉帳限額。
      </p>
      <AddPayeeForm banks={BANKS} />
    </div>
  );
}
