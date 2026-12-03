import { Panel, fmt } from "@/components/admin-ui";
import { taipeiDate } from "@/lib/utils";
import { SOURCE_165, SOURCE_DASHBOARD, SOURCE_LABEL, SOURCE_NPA, intelStats, isSyncing, listIntel, type IntelStatus } from "@/server/fraud/intel";
import { listPatterns } from "@/server/fraud/knowledge";
import { requireStaff } from "@/server/staff-auth";
import { reviewPatternAction } from "./actions";
import { ImportForm, SyncButton } from "./KnowledgeForms";
import PendingReview from "./PendingReview";

const ITEM_STATUS: Record<IntelStatus, { label: string; cls: string }> = {
  new: { label: "待整理", cls: "bg-slate-100 text-slate-600" },
  drafted: { label: "已產生草稿", cls: "bg-blue-50 text-blue-700" },
  duplicate: { label: "與既有手法重複", cls: "bg-neutral-100 text-neutral-600" },
  irrelevant: { label: "非詐騙手法", cls: "bg-neutral-100 text-neutral-500" },
  failed: { label: "整理失敗", cls: "bg-red-50 text-red-700" },
};

export default async function KnowledgePage() {
  await requireStaff();
  const stats = intelStats();
  const pending = listPatterns("pending");
  const active = listPatterns("active");
  const intel = listIntel(25);
  const last = stats.lastRun;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "使用中的手法卡", v: stats.activeScam + stats.activeBenign, note: `詐騙 ${stats.activeScam}・正常情境 ${stats.activeBenign}`, accent: "text-slate-900" },
          { label: "待審核", v: stats.pending, note: "AI 整理的新手法，確認後才會使用", accent: "text-amber-600" },
          { label: "來自 165 的手法卡", v: stats.from165, note: `已收錄 165 資料 ${stats.items} 則`, accent: "text-blue-600" },
          {
            label: "上次同步 165",
            v: last ? fmt(last.started_at) : "尚未同步",
            note: last
              ? !last.finished_at
                ? "整理中…"
                : last.error
                  ? `失敗：${last.error}`
                  : `新增 ${last.new_items} 則・產生 ${last.drafted} 張草稿`
              : "每天自動同步一次",
            accent: last?.error ? "text-red-600" : "text-slate-900",
            small: true,
          },
        ].map((k) => (
          <div key={k.label} className="card rounded-2xl! p-5">
            <div className="text-sm font-semibold text-neutral-600">{k.label}</div>
            <div className={`${k.small ? "text-xl mt-3" : "text-[32px] mt-2"} leading-none font-semibold tracking-tight tabular-nums ${k.accent}`}>{k.v}</div>
            <div className="text-xs text-slate-500 mt-1.5">{k.note}</div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6">
          <Panel title={`待審核的手法卡（${pending.length}）`} right={<SyncButton syncing={isSyncing()} waiting={stats.waiting} />}>
            {pending.length === 0 ? (
              <p className="text-sm text-neutral-500 py-6 text-center">目前沒有待審核的手法卡。按「立即同步 165」或在右側匯入新案例。</p>
            ) : (
              <PendingReview cards={pending} />
            )}
          </Panel>

          <Panel title="165 資料處理紀錄">
            <p className="text-xs text-neutral-500 mb-3 leading-relaxed">
              資料來源：
              <a href={SOURCE_DASHBOARD.page} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                {SOURCE_DASHBOARD.name}
              </a>
              的受騙案例（約每週新增一則）、
              <a href={SOURCE_NPA.page} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                {SOURCE_NPA.name}
              </a>
              的常見詐騙手法與新聞快訊，以及
              <a href={SOURCE_165.page} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                {SOURCE_165.name}
              </a>
              （政府開放資料，只整理近 3 年）。每天自動讀取，新的案例由小燈判斷是否為新手法；與既有手法重複的不會產生新卡。
              {stats.waiting > 0 && ` 尚有 ${stats.waiting} 則待整理，會在之後的排程陸續處理。`}
            </p>
            {intel.filter((i) => i.status !== "new").length === 0 ? (
              <p className="text-sm text-neutral-500 py-4 text-center">尚未處理任何資料</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-xs text-slate-500 text-left">
                  <tr>
                    <th className="font-normal py-1">標題</th>
                    <th className="font-normal">結果</th>
                    <th className="font-normal">說明</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {intel
                    .filter((i) => i.status !== "new")
                    .map((i) => (
                      <tr key={i.id} className="align-top">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-neutral-800">{i.title}</div>
                          <div className="text-xs text-neutral-400">
                            {SOURCE_LABEL[i.source] ?? i.source}
                            {i.published_at && `・${taipeiDate(i.published_at)}`}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className={`text-xs rounded px-1.5 py-0.5 font-medium ${ITEM_STATUS[i.status].cls}`}>{ITEM_STATUS[i.status].label}</span>
                          {i.pattern_id && <div className="text-xs font-mono text-neutral-400 mt-1">{i.pattern_id}</div>}
                        </td>
                        <td className="py-2.5 text-xs text-neutral-600 leading-relaxed">{i.note}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="匯入新案例">
            <p className="text-xs text-neutral-500 mb-3">看到 165 新聞稿、媒體報導或客戶回報的新手法，貼上後小燈會整理成手法卡草稿。</p>
            <ImportForm />
          </Panel>

          <Panel title={`使用中的手法卡（${active.length}）`}>
            <ul className="divide-y divide-slate-100 text-sm max-h-[520px] overflow-y-auto -mx-1 px-1">
              {active.map((c) => (
                <li key={c.id} className="py-2 flex items-center gap-2">
                  <span className={`text-[11px] rounded px-1.5 py-0.5 font-medium shrink-0 ${c.kind === "benign" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {c.kind === "benign" ? "正常" : c.category}
                  </span>
                  <span className="truncate text-neutral-800">{c.name}</span>
                  {c.createdBy === "sync-165" && <span className="text-[11px] text-blue-600 shrink-0">165</span>}
                  <form action={reviewPatternAction.bind(null, c.id, "retire")} className="ml-auto shrink-0">
                    <button className="text-xs text-neutral-400 hover:text-red-600">停用</button>
                  </form>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
