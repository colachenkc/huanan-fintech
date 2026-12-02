import { PauseCircle } from "lucide-react";
import { IconTile, PageTitle, PillBadge } from "@/components/bank-ui";
import { ntd } from "@/lib/banks";
import { requireUser } from "@/server/auth";
import { getTransfer } from "@/server/queries";
import { describeTarget } from "@/server/transfer/engine";
import ShareChat from "./ShareChat";

export default async function SharePage(props: PageProps<"/share">) {
  const user = await requireUser();
  const { transfer: transferId } = await props.searchParams;
  const t = typeof transferId === "string" ? getTransfer(transferId, user.id) : undefined;

  return (
    <div className="px-4 pt-6 pb-6 space-y-4">
      <PageTitle
        eyebrow={<PillBadge tag="AI 判讀">約 10 秒完成</PillBadge>}
        title="可疑對話檢查"
        subtitle={t ? "有人叫您轉這筆錢嗎？把對話分享給我們，AI 會幫您檢查是不是詐騙。" : "收到可疑的訊息嗎？轉帳前先讓 AI 幫您看看。"}
      />
      {t && (
        <section className="rounded-3xl bg-amber-50/90 border border-amber-200 p-5 flex items-start gap-3">
          <IconTile icon={PauseCircle} tone="amber" size="sm" />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-amber-950">
              {t.status === "held" ? "審核中的轉帳" : "這筆轉帳"}：{ntd(t.amount)}
            </div>
            <div className="text-sm text-amber-900/90 mt-1 break-all">{describeTarget(t)}</div>
          </div>
        </section>
      )}
      <ShareChat transferId={t?.id} transferHeld={t?.status === "held"} />
    </div>
  );
}
