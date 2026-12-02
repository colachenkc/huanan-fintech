import { Lighthouse, PhoneCall } from "lucide-react";
import type { getCase } from "@/server/admin";
import { RECOMMENDATION_LABEL, assessCase, type Recommendation } from "@/server/fraud/assess";

const TONE: Record<Recommendation, string> = {
  confirm_fraud: "bg-red-600 text-white",
  reject: "bg-red-50 text-red-700 border border-red-200",
  call_customer: "bg-amber-50 text-amber-800 border border-amber-200",
  release: "bg-emerald-50 text-emerald-700 border border-emerald-200",
};
const CONFIDENCE = { high: "把握度高", medium: "把握度中", low: "把握度低" };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-blue-100 bg-linear-to-br from-white via-white to-blue-50/70 shadow-sm p-5">
      <div className="flex items-center gap-2.5">
        <span className="grid place-items-center w-8 h-8 rounded-full bg-linear-to-br from-blue-600 to-sky-400 text-white">
          <Lighthouse size={16} />
        </span>
        <h2 className="text-base font-semibold tracking-tight text-neutral-900">小燈綜合判斷</h2>
        <span className="text-xs text-neutral-500">整合金流評分、關懷提問、客戶分享的對話與警示名單，僅供專員參考</span>
      </div>
      {children}
    </section>
  );
}

/** 載入中（模型判斷約需 5–10 秒，頁面其他部分會先顯示） */
export function AssessmentSkeleton() {
  return (
    <Shell>
      <div className="mt-4 flex items-center gap-2 text-sm text-neutral-500">
        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
        小燈正在整理這個案件的所有資料…
      </div>
      <div className="mt-3 space-y-2 animate-pulse">
        <div className="h-4 w-2/3 rounded bg-neutral-200/70" />
        <div className="h-4 w-1/2 rounded bg-neutral-200/70" />
      </div>
    </Shell>
  );
}

export default async function AssessmentPanel({ data }: { data: NonNullable<ReturnType<typeof getCase>> }) {
  const a = await assessCase(data);
  const against = a.evidence.filter((e) => e.pointsTo === "詐騙");
  const forItems = a.evidence.filter((e) => e.pointsTo === "正常");
  return (
    <Shell>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className={`rounded-lg px-3 py-1.5 text-[15px] font-bold ${TONE[a.recommendation]}`}>{RECOMMENDATION_LABEL[a.recommendation]}</span>
        <span className="text-xs font-medium text-neutral-500">{CONFIDENCE[a.confidence]}</span>
        <p className="text-[15px] font-semibold text-neutral-900 basis-full sm:basis-auto">{a.headline}</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4 mt-4 text-sm">
        <div>
          <div className="text-xs font-semibold text-neutral-500 mb-1.5">支持是詐騙的證據</div>
          {against.length ? (
            <ul className="space-y-1.5">
              {against.map((e, i) => (
                <li key={i} className="flex gap-2">
                  <span className="shrink-0 text-[11px] font-semibold rounded bg-red-50 text-red-700 px-1.5 py-0.5 h-fit">{e.source}</span>
                  <span className="text-neutral-800">{e.text}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-neutral-400">無</p>
          )}
          {forItems.length > 0 && (
            <>
              <div className="text-xs font-semibold text-neutral-500 mt-3 mb-1.5">支持是正常交易</div>
              <ul className="space-y-1.5">
                {forItems.map((e, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="shrink-0 text-[11px] font-semibold rounded bg-emerald-50 text-emerald-700 px-1.5 py-0.5 h-fit">{e.source}</span>
                    <span className="text-neutral-800">{e.text}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="space-y-3">
          {a.conflicts.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-neutral-500 mb-1.5">需要確認的地方</div>
              <ul className="list-disc pl-4 space-y-1 text-amber-900">
                {a.conflicts.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-xl bg-white border border-neutral-200 p-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-500 mb-1.5">
              <PhoneCall size={13} /> 致電客戶時可以這樣問
            </div>
            <ol className="list-decimal pl-4 space-y-1 text-neutral-800">
              {a.callScript.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      {a.adjusted && <p className="text-xs text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-1.5 mt-3">{a.adjusted}</p>}
      <p className="text-[11px] text-neutral-400 mt-3">
        {a.engine === "llm" ? `AI Agent 判斷・${(a.latencyMs / 1000).toFixed(1)} 秒` : "AI 模型無法使用，以規則產生"}・資料有更新（例如客戶又分享對話）會自動重新判斷
      </p>
    </Shell>
  );
}
