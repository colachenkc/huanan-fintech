import { BANKS } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getAccounts, getPayees } from "@/server/queries";
import { limitsFor } from "@/server/transfer/guards";
import TransferFlow from "./TransferFlow";

export default async function TransferPage(props: PageProps<"/transfer">) {
  const user = await requireUser();
  const { payee } = await props.searchParams;
  return (
    <TransferFlow
      accounts={getAccounts(user.id).map((a) => ({ accountNo: a.account_no, type: a.type, balance: a.balance }))}
      payees={getPayees(user.id).map((p) => ({
        id: p.id,
        bankCode: p.bank_code,
        accountNo: p.account_no,
        name: p.name,
        nickname: p.nickname,
        designated: Boolean(p.designated),
      }))}
      banks={BANKS}
      limits={limitsFor(user)}
      initialPayeeId={typeof payee === "string" ? payee : undefined}
    />
  );
}
