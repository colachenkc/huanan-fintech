import { ChevronRight, ExternalLink } from "lucide-react";
import type { ChatRecord } from "@/server/fraud/chat-store";
import { casesForPatterns } from "@/server/fraud/intel";
import { getPatterns } from "@/server/fraud/knowledge";

const LEVEL = {
  high: { label: "高風險", cls: "bg-red-600 text-white" },
  medium: { label: "中風險", cls: "bg-amber-500 text-white" },
  low: { label: "低風險", cls: "bg-emerald-600 text-white" },
};
const ACCOUNT = {
  match: { text: "對話中要求轉入的帳號，與本筆收款帳號相同", cls: "bg-red-50 text-red-800 border-red-200" },
  mismatch: { text: "對話中有出現帳號，但與本筆收款帳號不同", cls: "bg-amber-50 text-amber-900 border-amber-200" },
  none: { text: "對話中沒有出現帳號", cls: "bg-slate-50 text-slate-600 border-slate-200" },
  "n/a": { text: "客戶分享時未指定轉帳", cls: "bg-slate-50 text-slate-600 border-slate-200" },
};

export default function ChatAnalysisView({ rec }: { rec: ChatRecord }) {
  const r = rec.result;
  const L = LEVEL[r.riskLevel];
  const A = ACCOUNT[r.accountCheck];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className={`text-xs rounded px-2 py-0.5 ${L.cls}`}>{L.label}</span>
        <span className="font-semibold tabular-nums">{r.riskScore} 分</span>
        {r.scamType !== "無" && <span className="text-xs rounded bg-slate-100 px-2 py-0.5">{r.scamType}</span>}
      </div>

      <div className={`text-sm border rounded-lg px-3 py-2 ${A.cls}`}>
        {A.text}
        {r.accounts.length > 0 && (
          <span className="font-mono text-xs ml-2">{r.accounts.map((a) => `${a.bankCode ? a.bankCode + "-" : ""}${a.account}`).join("、")}</span>
        )}
      </div>

      <p className="text-sm">{r.summary}</p>

      {r.matchedPatterns.length > 0 && <MatchedPatterns patterns={r.matchedPatterns} />}

      {r.redFlags.length > 0 && (
        <div>
          <div className="text-xs text-slate-500 mb-1">可疑語句</div>
          <ul className="space-y-1.5">
            {r.redFlags.map((f, i) => (
              <li key={i} className="text-sm">
                <span className="bg-red-50 border-l-4 border-red-300 px-2 py-0.5">「{f.quote}」</span>
                <span className={`ml-1 text-xs ${f.verified ? "text-emerald-700" : "text-slate-400"}`}>
                  {f.verified ? "✓ 已核對原文" : "未能核對原文"}
                </span>
                <div className="text-slate-600 text-xs mt-0.5 pl-1">{f.reason}</div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.verifyNotes.length > 0 && (
        <div>
          <div className="text-xs text-slate-500 mb-1">建議向客戶確認</div>
          <ul className="list-disc pl-5 text-sm space-y-0.5">
            {r.verifyNotes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {r.benignSignals.length > 0 && (
        <div>
          <div className="text-xs text-slate-500 mb-1">支持正常交易的跡象</div>
          <ul className="list-disc pl-5 text-sm space-y-0.5 text-slate-600">
            {r.benignSignals.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-xs text-slate-500">原始對話</summary>
        <pre className="whitespace-pre-wrap font-sans text-xs bg-white/50 rounded-lg p-3 mt-1 max-h-72 overflow-auto">{rec.inputText}</pre>
      </details>
    </div>
  );
}

/** 符合的手法卡：點開看卡片重點，以及 165 資料中歸到這張卡的真實案例 */
function MatchedPatterns({ patterns }: { patterns: { id: string; name: string }[] }) {
  const ids = patterns.map((p) => p.id);
  const cards = getPatterns(ids);
  const cases = casesForPatterns(ids, 3);
  return (
    <div>
      <div className="text-xs text-slate-500 mb-1">符合的手法卡（點開看相似案例）</div>
      <div className="rounded-lg border border-sky-200 divide-y divide-sky-100 overflow-hidden">
        {patterns.map((p) => {
          const card = cards.get(p.id);
          const c = cases[p.id];
          return (
            <details key={p.id} className="group bg-sky-50/40 open:bg-white">
              <summary className="flex items-center gap-2 px-3 py-2 cursor-pointer list-none text-sm">
                <ChevronRight size={14} className="text-sky-600 transition group-open:rotate-90 shrink-0" />
                <span className="font-medium text-sky-900">{p.name}</span>
                {card && <span className="text-xs text-slate-400">{card.category}</span>}
                <span className="ml-auto text-xs text-slate-500 tabular-nums">{c?.total ? `相似案例 ${c.total} 則` : "尚無相似案例"}</span>
              </summary>
              <div className="px-3 pb-3 pl-8 space-y-3 text-sm">
                {card && (
                  <div>
                    <p className="text-slate-700 leading-relaxed">{card.summary}</p>
                    {card.redFlags.length > 0 && (
                      <ul className="mt-1.5 flex flex-wrap gap-1">
                        {card.redFlags.slice(0, 4).map((f) => (
                          <li key={f} className="text-xs rounded bg-slate-100 text-slate-600 px-1.5 py-0.5">
                            {f}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {c?.cases.length ? (
                  <ul className="space-y-2">
                    {c.cases.map((x) => (
                      <li key={x.title + x.date} className="rounded-lg bg-slate-50 border border-slate-100 p-2.5">
                        <div className="flex items-start gap-2">
                          <span className="font-medium text-slate-800 text-[13px]">{x.title}</span>
                          {x.url && (
                            <a href={x.url} target="_blank" rel="noreferrer" className="ml-auto shrink-0 text-blue-600 hover:text-blue-700" aria-label="原始資料">
                              <ExternalLink size={13} />
                            </a>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {x.source}
                          {x.date && `・${x.date}`}
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{x.excerpt}</p>
                      </li>
                    ))}
                    {c.total > c.cases.length && <li className="text-xs text-slate-400">另有 {c.total - c.cases.length} 則相似案例</li>}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-400">165 資料中還沒有歸到這張卡的案例</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
