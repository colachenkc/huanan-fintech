import Link from "next/link";
import { PageTitle, Tag } from "@/components/bank-ui";
import { BANKS, bankName } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getPayees } from "@/server/queries";
import { deletePayeeAction } from "./actions";
import AddPayeeForm from "./AddPayeeForm";

export default async function PayeesPage() {
  const user = await requireUser();
  const payees = getPayees(user.id);
  return (
    <div className="px-4 pt-6 pb-6 space-y-4">
      <PageTitle title="常用帳號" subtitle="約定帳號需臨櫃設定，轉帳額度較高。" />
      <section className="card px-5 py-1 divide-y divide-neutral-100">
        {payees.map((p) => (
          <div key={p.id} className="py-3.5 flex items-center gap-3">
            <span className="grid place-items-center w-10 h-10 rounded-full bg-neutral-100 text-neutral-600 text-[15px] font-bold shrink-0">
              {(p.nickname ?? p.name).slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-semibold text-neutral-900 whitespace-nowrap">{p.nickname ?? p.name}</span>
                {p.designated ? <Tag tone="blue">約定</Tag> : <Tag>常用</Tag>}
              </div>
              <div className="text-[13px] text-neutral-600 mt-0.5 truncate">
                {p.nickname ? `${p.name}・` : ""}
                {bankName(p.bank_code)}
              </div>
              <div className="text-[13px] text-neutral-500 font-mono">
                {p.bank_code}-{p.account_no}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <Link href={`/transfer?payee=${p.id}`} className="btn-primary rounded-lg px-3 py-1.5 text-[13px]">
                轉帳
              </Link>
              {!p.designated && (
                <form action={deletePayeeAction.bind(null, p.id)}>
                  <button className="text-[13px] font-semibold text-neutral-500 hover:text-red-600">刪除</button>
                </form>
              )}
            </div>
          </div>
        ))}
      </section>
      <AddPayeeForm banks={BANKS} />
    </div>
  );
}
