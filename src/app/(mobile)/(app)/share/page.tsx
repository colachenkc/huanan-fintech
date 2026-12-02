import { PauseCircle } from "lucide-react";
import { AGENT_NAME, AgentSays, IconTile, PageTitle, PillBadge } from "@/components/bank-ui";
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
        eyebrow={<PillBadge tag={`${AGENT_NAME}判讀`}>約 10 秒完成</PillBadge>}
        title="可疑對話檢查"
      />
      <AgentSays>
        {/* 手動分行，避免句子在奇怪的地方斷開 */}
        {(t
          ? [`您好，我是${AGENT_NAME}。`, "有人叫您轉這筆錢嗎？", "把對話給我看，我幫您檢查。"]
          : [`您好，我是${AGENT_NAME}。`, "收到可疑的訊息嗎？", "轉帳前先讓我幫您看一眼。"]
        ).map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        ))}
      </AgentSays>
      {t && (
        <section className="rounded-3xl bg-amber-50/90 border border-amber-200 p-5 flex items-start gap-3">
          <IconTile icon={PauseCircle} tone="amber" size="sm" />
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-amber-950">
              {t.status === "held" ? "審核中的轉帳" : "這筆轉帳"}：{ntd(t.amount)}
            </div>
            <div className="text-sm text-amber-900/90 mt-1 wrap-anywhere">{describeTarget(t)}</div>
          </div>
        </section>
      )}
      <ShareChat transferId={t?.id} transferHeld={t?.status === "held"} />
    </div>
  );
}
