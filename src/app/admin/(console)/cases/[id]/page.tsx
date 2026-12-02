import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { DecisionBadge, GUARD_LABEL, Panel, REVIEW_LABEL, StatusBadge, fmt } from "@/components/admin-ui";
import { bankName, ntd } from "@/lib/banks";
import { getCase } from "@/server/admin";
import { RISK_CONFIG } from "@/server/fraud/txn-risk";
import { requireStaff } from "@/server/staff-auth";
import { RiskScoreCard } from "@/components/ui/risk-score-card";
import AssessmentPanel, { AssessmentSkeleton } from "./AssessmentPanel";
import ChatAnalysisView from "./ChatAnalysisView";
import ReviewForm from "./ReviewForm";

export default async function CasePage(props: PageProps<"/admin/cases/[id]">) {
  await requireStaff();
  const { id } = await props.params;
  const data = getCase(id);
  if (!data) notFound();
  const { c, customer, account, recent, payeeHistory, stats, designatedPayee, watch, otherSenders, review, guards, chats } = data;

  // 給審核人員的重點訊號（由資料自動整理）
  const signals: { level: "high" | "mid" | "info"; text: string }[] = [];
  if (watch) signals.push({ level: "high", text: `收款帳戶已列為警示帳戶：${watch.reason}` });
  if (payeeHistory.n === 0) signals.push({ level: "mid", text: "客戶首次轉帳給此帳戶" });
  else signals.push({ level: "info", text: `客戶過去曾轉帳給此帳戶 ${payeeHistory.n} 次，共 ${ntd(payeeHistory.total)}` });
  if (c.amount > account.balance * 0.3) signals.push({ level: "mid", text: `佔帳戶餘額 ${Math.round((c.amount / account.balance) * 100)}%` });
  if (customer.age >= 65) signals.push({ level: "mid", text: `高齡客戶（${customer.age} 歲），屬詐騙高風險族群` });
  if (otherSenders > 0) signals.push({ level: "high", text: `另有 ${otherSenders} 位本行客戶也轉帳到此帳戶（可能為人頭帳戶）` });
  if (designatedPayee) signals.push({ level: "info", text: `收款人在客戶的${designatedPayee.designated ? "約定" : "常用"}帳號名單中（${designatedPayee.nickname ?? designatedPayee.name}）` });
  // 金流風險評分（取最後一次計算，也就是 OTP 驗證後的結果）
  const risk = guards.findLast((g) => g.guard === "risk")?.detail as
    | {
        score: number;
        level: "low" | "medium" | "high";
        factors: { label: string; points: number }[];
        care?: { question: string; answer: string; points: number }[];
        scoreBeforeCare?: number;
      }
    | undefined;
  const latestChat = chats[0]?.result ?? null;
  const sigCls = { high: "bg-red-50 text-red-800 border-red-200", mid: "bg-amber-50 text-amber-900 border-amber-200", info: "bg-slate-50 text-slate-700 border-slate-200" };

  return (
    <div className="space-y-4">
      <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-800">‹ 返回審核佇列</Link>

      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">案件 {c.id}</h1>
        <StatusBadge status={c.status} />
        <span className="text-sm text-slate-500">建立於 {fmt(c.created_at)}</span>
      </div>

      {/* 小燈綜合判斷：模型判斷時頁面其他部分先顯示 */}
      <Suspense fallback={<AssessmentSkeleton />}>
        <AssessmentPanel data={data} />
      </Suspense>

      <div className="grid lg:grid-cols-[1fr_360px] gap-4 items-start">
        <div className="space-y-4">
          <Panel title="交易內容">
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
              <Field k="金額" v={<b className="text-lg tabular-nums">{ntd(c.amount)}</b>} />
              <Field k="帳號類型" v={c.designated ? "約定轉入帳號" : "非約定轉入帳號"} />
              <Field k="轉出帳戶" v={<span className="font-mono">{c.from_account}</span>} />
              <Field k="轉出後餘額" v={<span className="tabular-nums">{ntd(account.balance - c.amount)}</span>} />
              <Field k="轉入銀行" v={`${c.to_bank} ${bankName(c.to_bank)}`} />
              <Field k="轉入帳號" v={<span className="font-mono">{c.to_account}</span>} />
              <Field k="戶名" v={c.to_name} />
              <Field k="附言" v={c.memo || "—"} />
            </div>
          </Panel>

          <div className="grid sm:grid-cols-2 gap-4 items-start">
            <RiskScoreCard
              title="金流風險"
              score={risk?.score ?? null}
              level={risk?.level ?? null}
              caption={risk ? undefined : "這筆交易沒有評分紀錄"}
            >
              {risk && (
                <>
                  <table className="w-full text-sm">
                    <tbody>
                      {risk.factors.map((f, i) => (
                        <tr key={i} className="border-t border-slate-200/70">
                          <td className={`py-1.5 w-12 tabular-nums font-medium ${f.points > 0 ? "text-red-700" : "text-emerald-700"}`}>
                            {f.points > 0 ? "+" : ""}
                            {f.points}
                          </td>
                          <td className="py-1.5">{f.label}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {risk.care && risk.care.length > 0 && (
                    <div className="mt-3 rounded-lg bg-white/70 border border-slate-200/70 p-3">
                      <div className="text-xs font-semibold text-slate-500 mb-1.5">
                        小燈關懷提問（客戶回答前 {risk.scoreBeforeCare} 分 → 回答後 {risk.score} 分）
                      </div>
                      <ul className="space-y-1 text-sm">
                        {risk.care.map((a, i) => (
                          <li key={i}>
                            <span className="text-slate-500">{a.question}</span>
                            <span className={`ml-1.5 font-medium ${a.points > 0 ? "text-red-700" : "text-slate-800"}`}>{a.answer}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="text-xs text-slate-500 mt-2">
                    中風險 ≥ {RISK_CONFIG.thresholds.medium}（提醒、列入觀察）・高風險 ≥ {RISK_CONFIG.thresholds.high}（暫停審核）
                  </p>
                </>
              )}
            </RiskScoreCard>
            <RiskScoreCard
              title="對話風險（小燈 AI）"
              score={latestChat?.riskScore ?? null}
              level={latestChat?.riskLevel ?? null}
              caption={latestChat ? undefined : "客戶尚未分享對話"}
              delay={200}
            >
              {latestChat && (
                <div className="text-sm space-y-1.5">
                  {latestChat.scamType !== "無" && (
                    <div>
                      手法：<b>{latestChat.scamType}</b>
                    </div>
                  )}
                  <div className={latestChat.accountCheck === "match" ? "text-red-700 font-medium" : "text-slate-600"}>
                    {latestChat.accountCheck === "match"
                      ? "對話中要求轉入的帳號 = 本筆收款帳號"
                      : latestChat.accountCheck === "mismatch"
                        ? "對話中的帳號與本筆收款帳號不同"
                        : "對話中沒有出現帳號"}
                  </div>
                  <p className="text-slate-600">{latestChat.summary}</p>
                </div>
              )}
            </RiskScoreCard>
          </div>

          <Panel title={`客戶分享的對話（${chats.length}）`}>
            {chats.length === 0 ? (
              <p className="text-sm text-slate-400">
                客戶尚未分享對話。結果頁會提示客戶「有人叫您轉這筆錢嗎？」，也可以在電話聯繫時請客戶從 App 分享。
              </p>
            ) : (
              <div className="space-y-5">
                {chats.map((ch) => (
                  <ChatAnalysisView key={ch.id} rec={ch} />
                ))}
              </div>
            )}
          </Panel>

          <Panel title="其他參考資訊">
            <ul className="space-y-2">
              {signals.map((s, i) => (
                <li key={i} className={`text-sm border rounded-lg px-3 py-2 ${sigCls[s.level]}`}>{s.text}</li>
              ))}
            </ul>
          </Panel>

          <Panel title="系統檢查紀錄">
            <table className="w-full text-sm">
              <thead className="text-xs text-slate-500 text-left">
                <tr>
                  <th className="font-normal py-1">檢查項目</th>
                  <th className="font-normal">結果</th>
                  <th className="font-normal">說明</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {guards.map((g, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 whitespace-nowrap align-top">{GUARD_LABEL[g.guard] ?? g.guard}</td>
                    <td className="py-2 pr-3 whitespace-nowrap align-top">
                      <DecisionBadge d={g.decision} />
                    </td>
                    <td className="py-2 text-slate-600 text-xs align-top">
                      {guardSummary(g) && <div className="text-slate-700">{guardSummary(g)}</div>}
                      {g.reason && <div>{g.reason}</div>}
                      {g.detail && g.guard !== "risk" && g.guard !== "chat" && (
                        <div className="font-mono text-xs text-slate-400 mt-0.5 break-all">{JSON.stringify(g.detail)}</div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-slate-400 mt-2">每筆交易會檢查兩次（按「下一步」時、輸入 OTP 後），所以同一項目可能出現兩次。</p>
          </Panel>

          <Panel title="客戶近期交易">
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {recent.map((t) => (
                  <tr key={t.id} className={t.transfer_id === c.id ? "bg-amber-50" : ""}>
                    <td className="py-1.5 text-slate-500 tabular-nums w-28">{fmt(t.created_at)}</td>
                    <td>{t.counterparty_name}</td>
                    <td className="text-xs text-slate-400">{t.memo}</td>
                    <td className={`text-right tabular-nums ${t.direction === "credit" ? "text-emerald-600" : ""}`}>
                      {t.direction === "credit" ? "+" : "−"}
                      {t.amount.toLocaleString("zh-TW")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-slate-400 mt-2">
              歷史轉帳支出 {stats.n} 筆，平均 {ntd(Math.round(stats.avgDebit))}，最大單筆 {ntd(stats.maxDebit)}
            </p>
          </Panel>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4">
          <Panel title="客戶資料">
            <div className="text-sm space-y-1.5">
              <div className="text-base font-medium">
                {customer.name} <span className="text-slate-500 text-sm font-normal">{customer.age} 歲</span>
              </div>
              <div className="text-slate-600">{customer.persona}</div>
              <div>📞 {customer.phone}</div>
              <div>
                帳戶餘額 <b className="tabular-nums">{ntd(account.balance)}</b>
              </div>
            </div>
          </Panel>

          {c.status === "held" ? (
            <Panel title="審核決定">
              <ReviewForm transferId={c.id} />
            </Panel>
          ) : review ? (
            <Panel title="審核結果">
              <div className="text-sm space-y-1">
                <div>
                  <b>{REVIEW_LABEL[review.action]}</b> · {review.staff_name} · {fmt(review.created_at)}
                </div>
                {review.note && <div className="text-slate-600 bg-slate-50 rounded p-2">{review.note}</div>}
                {c.status_reason && <div className="text-xs text-slate-500">客戶端顯示：{c.status_reason}</div>}
              </div>
            </Panel>
          ) : (
            <Panel title="處理結果">
              <p className="text-sm text-slate-600">{c.status_reason ?? "系統自動處理"}</p>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

/** 金流評分與對話分析的檢查紀錄改用一句話摘要，不顯示原始 JSON */
function guardSummary(g: { guard: string; detail?: Record<string, unknown> }) {
  const d = g.detail as Record<string, unknown> | undefined;
  if (!d) return "";
  const lv = { high: "高風險", medium: "中風險", low: "低風險" } as Record<string, string>;
  if (g.guard === "risk") return `${d.stage === "preview" ? "按「下一步」時" : "OTP 驗證後"}：${d.score} 分・${lv[String(d.level)] ?? d.level}`;
  if (g.guard === "chat") return `${lv[String(d.level)] ?? d.level}${d.scamType && d.scamType !== "無" ? `・${d.scamType}` : ""}`;
  return "";
}

function Field({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between sm:block border-b border-slate-100 sm:border-0 py-1">
      <div className="text-xs text-slate-500">{k}</div>
      <div>{v}</div>
    </div>
  );
}
