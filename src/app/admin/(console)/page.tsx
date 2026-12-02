import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import { GUARD_LABEL, Panel, REVIEW_LABEL, StatusBadge, fmt } from "@/components/admin-ui";
import { bankName, ntd } from "@/lib/banks";
import { dashboardStats, listBlocked, listCases, listWatching, type CaseRow } from "@/server/admin";
import { chatsForTransfer } from "@/server/fraud/chat-store";
import { requireStaff } from "@/server/staff-auth";
import type { GuardResult } from "@/server/transfer/types";

function riskScore(c: CaseRow) {
  const d = (JSON.parse(c.guard_results) as GuardResult[]).findLast((g) => g.guard === "risk")?.detail as { score: number } | undefined;
  return d?.score ?? null;
}

const CHAT_BADGE = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-emerald-100 text-emerald-700",
};
const CHAT_LABEL = { high: "高風險", medium: "中風險", low: "低風險" };
function chatBadge(level: "high" | "medium" | "low" | undefined) {
  if (!level) return <span className="text-xs text-slate-400">未分享</span>;
  return <span className={`text-xs rounded px-1.5 py-0.5 font-medium ${CHAT_BADGE[level]}`}>💬 {CHAT_LABEL[level]}</span>;
}

function triggeredBy(c: CaseRow) {
  const g = (JSON.parse(c.guard_results) as GuardResult[]).filter((r) => r.decision !== "allow" && r.guard !== "chat");
  return g.map((r) => GUARD_LABEL[r.guard] ?? r.guard).filter((v, i, a) => a.indexOf(v) === i).join("、") || "—";
}

export default async function AdminHome(props: PageProps<"/admin">) {
  await requireStaff();
  const { view } = await props.searchParams;
  const filter = view === "reviewed" ? "reviewed" : view === "all" ? "all" : "pending";
  const stats = dashboardStats();
  const cases = listCases(filter);
  const blocked = listBlocked(10);
  // 直接綁定的，或客戶轉帳前檢查過、提到同一個收款帳戶的對話
  const chatLevels = new Map(cases.map((c) => [c.id, chatsForTransfer(c)[0]?.result.riskLevel]));
  const watching = listWatching(10);

  const tab = (v: string, label: string) => (
    <Link
      href={v === "pending" ? "/admin" : `/admin?view=${v}`}
      className={`text-xs px-2.5 py-1 rounded ${filter === v ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
    >
      {label}
    </Link>
  );

  return (
    <div className="space-y-6">
      <AutoRefresh />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "待審核", v: stats.pending, accent: "text-amber-600" },
          { label: "今日成功轉帳", v: stats.todayTransfers, accent: "text-slate-900" },
          { label: "今日拒絕／阻擋", v: stats.todayBlocked, accent: "text-red-600" },
          { label: "累計確認詐騙", v: stats.fraudConfirmed, accent: "text-red-700" },
        ].map((k) => (
          <div key={k.label} className="card rounded-2xl! p-5">
            <div className="text-sm font-semibold text-neutral-600">{k.label}</div>
            <div className={`text-[32px] leading-none font-semibold tracking-tight tabular-nums mt-2 ${k.accent}`}>
              {k.v.n} <span className="text-base font-medium text-neutral-500">筆</span>
            </div>
            <div className="text-xs text-slate-500 tabular-nums mt-0.5">{ntd(k.v.amt)}</div>
          </div>
        ))}
      </div>

      <Panel
        title="審核佇列"
        right={
          <div className="flex gap-1">
            {tab("pending", "待審核")}
            {tab("reviewed", "已審核")}
            {tab("all", "全部")}
          </div>
        }
      >
        {cases.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            {filter === "pending" ? "目前沒有待審核案件（每 5 秒自動更新）" : "沒有案件"}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-xs text-slate-500 text-left">
              <tr>
                <th className="py-2 font-normal">時間</th>
                <th className="font-normal">客戶</th>
                <th className="font-normal">轉入對象</th>
                <th className="font-normal text-right">金額</th>
                <th className="font-normal pl-4">觸發規則</th>
                <th className="font-normal text-right pr-4">風險分數</th>
                <th className="font-normal">客戶分享對話</th>
                <th className="font-normal">狀態</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cases.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2.5 text-slate-500 tabular-nums">{fmt(c.created_at)}</td>
                  <td>
                    {c.user_name} <span className="text-slate-400">{c.user_age} 歲</span>
                  </td>
                  <td>
                    {c.to_name}
                    <div className="text-xs text-slate-400 font-mono">
                      {bankName(c.to_bank)} {c.to_account}
                    </div>
                  </td>
                  <td className="text-right tabular-nums font-medium">{ntd(c.amount)}</td>
                  <td className="pl-4 text-slate-600">{triggeredBy(c)}</td>
                  <td className="text-right pr-4 tabular-nums">{riskScore(c) ?? "—"}</td>
                  <td>{chatBadge(chatLevels.get(c.id))}</td>
                  <td>
                    <StatusBadge status={c.status} />
                    {c.review_action && (
                      <div className="text-xs text-slate-400 mt-0.5">
                        {REVIEW_LABEL[c.review_action]} · {c.reviewer_name}
                      </div>
                    )}
                  </td>
                  <td className="text-right">
                    <Link href={`/admin/cases/${c.id}`} className="text-xs text-sky-700 hover:underline">
                      {c.status === "held" ? "審核 ›" : "查看 ›"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>

      <Panel title="中風險觀察名單（已放行，客戶有收到提醒；近 7 天）">
        {watching.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-3">沒有紀錄</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {watching.map((w) => (
              <li key={w.id} className="py-2 flex gap-4 items-center">
                <span className="text-slate-500 tabular-nums w-24 shrink-0">{fmt(w.created_at)}</span>
                <span className="w-28 shrink-0">{w.user_name}</span>
                <span className="w-56 shrink-0 truncate">
                  {w.to_name} <span className="text-slate-400 font-mono text-xs">{w.to_bank}-{w.to_account}</span>
                </span>
                <span className="w-28 shrink-0 text-right tabular-nums">{ntd(w.amount)}</span>
                <span className="w-14 shrink-0 text-right tabular-nums text-amber-700 font-medium">{w.risk?.score} 分</span>
                <span className="text-slate-500 truncate flex-1">{w.risk?.factors.filter((f) => f.points > 0).map((f) => f.label).join("、")}</span>
                <Link href={`/admin/cases/${w.id}`} className="text-xs text-sky-700 hover:underline shrink-0">查看 ›</Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="近期系統自動阻擋（警示帳戶、限額等，不需人工審核）">
        {blocked.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-3">沒有紀錄</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {blocked.map((b) => (
              <li key={b.id} className="py-2 flex gap-4">
                <span className="text-slate-500 tabular-nums w-24 shrink-0">{fmt(b.created_at)}</span>
                <span className="w-28 shrink-0">{b.user_name}</span>
                <span className="w-56 shrink-0 truncate">
                  {b.to_name} <span className="text-slate-400 font-mono text-xs">{b.to_bank}-{b.to_account}</span>
                </span>
                <span className="w-28 shrink-0 text-right tabular-nums">{ntd(b.amount)}</span>
                <span className="text-slate-500 truncate">{b.status_reason}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-slate-400 mt-2">註：轉入警示帳戶的嘗試一律留紀錄；單純輸入錯誤（帳號格式、超過限額、餘額不足）不建立紀錄。</p>
      </Panel>
    </div>
  );
}
