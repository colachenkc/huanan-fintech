import { fmt } from "@/components/admin-ui";
import type { ChatRecord } from "@/server/fraud/chat-store";

const LEVEL = {
  high: { label: "高風險", cls: "bg-red-600 text-white" },
  medium: { label: "中風險", cls: "bg-amber-500 text-white" },
  low: { label: "低風險", cls: "bg-emerald-600 text-white" },
};
const SOURCE = { paste: "貼上文字", file: "LINE 聊天記錄檔", image: "截圖（AI 辨識文字）" };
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
        <span className="text-xs text-slate-400 ml-auto">
          {fmt(rec.createdAt)} · {SOURCE[rec.source]} · {r.engine} · {(r.latencyMs / 1000).toFixed(1)}s
        </span>
      </div>

      <div className={`text-sm border rounded-lg px-3 py-2 ${A.cls}`}>
        {A.text}
        {r.accounts.length > 0 && (
          <span className="font-mono text-xs ml-2">{r.accounts.map((a) => `${a.bankCode ? a.bankCode + "-" : ""}${a.account}`).join("、")}</span>
        )}
      </div>

      <p className="text-sm">{r.summary}</p>

      {r.matchedPatterns.length > 0 && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          <span className="text-slate-500">符合手法卡：</span>
          {r.matchedPatterns.map((p) => (
            <span key={p.id} className="rounded bg-sky-50 text-sky-800 border border-sky-200 px-1.5 py-0.5">
              {p.name}
            </span>
          ))}
        </div>
      )}

      {r.redFlags.length > 0 && (
        <div>
          <div className="text-xs text-slate-500 mb-1">可疑語句</div>
          <ul className="space-y-1.5">
            {r.redFlags.map((f, i) => (
              <li key={i} className="text-sm">
                <span className="bg-red-50 border-l-4 border-red-300 px-2 py-0.5">「{f.quote}」</span>
                <span className={`ml-1 text-[11px] ${f.verified ? "text-emerald-700" : "text-slate-400"}`}>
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
        <pre className="whitespace-pre-wrap font-sans text-xs bg-slate-50 rounded-lg p-3 mt-1 max-h-72 overflow-auto">{rec.inputText}</pre>
      </details>
    </div>
  );
}
