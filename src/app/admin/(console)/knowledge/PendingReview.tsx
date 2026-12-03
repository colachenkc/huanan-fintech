"use client";

// 待審核手法卡：可依類別篩選、勾選多張一起上架或退回（一次匯入大量 165 歷史案例時用）
import { ChevronDown, ExternalLink } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import type { PatternCard } from "@/server/fraud/knowledge";
import { cn } from "@/lib/utils";
import { bulkReviewAction } from "./actions";

export default function PendingReview({ cards }: { cards: PatternCard[] }) {
  const [category, setCategory] = useState<string>("全部");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards) m.set(c.category, (m.get(c.category) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [cards]);
  const shown = category === "全部" ? cards : cards.filter((c) => c.category === category);
  // 已經不在列表上的卡（例如剛上架）不算在勾選內
  const chosen = cards.filter((c) => selected.has(c.id)).map((c) => c.id);
  const allShownSelected = shown.length > 0 && shown.every((c) => selected.has(c.id));

  const toggle = (set: Set<string>, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  };
  function review(ids: string[], decision: "approve" | "reject") {
    if (!ids.length) return;
    setMsg("");
    start(async () => {
      const n = await bulkReviewAction(ids, decision);
      setSelected((s) => new Set([...s].filter((id) => !ids.includes(id))));
      setMsg(`已${decision === "approve" ? "上架" : "退回"} ${n} 張`);
    });
  }

  return (
    <div>
      {/* 類別篩選 */}
      <div className="flex flex-wrap gap-1.5">
        {[["全部", cards.length] as const, ...categories].map(([name, n]) => (
          <button
            key={name}
            type="button"
            onClick={() => setCategory(name)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs transition",
              category === name ? "border-blue-500 bg-blue-50 text-blue-700 font-semibold" : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300",
            )}
          >
            {name} <span className="tabular-nums opacity-70">{n}</span>
          </button>
        ))}
      </div>

      {/* 批次操作列 */}
      <div className="sticky top-[76px] z-10 mt-3 flex items-center gap-3 rounded-xl border border-neutral-200 bg-white/95 backdrop-blur px-3 py-2">
        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
          <input
            type="checkbox"
            className="size-4 accent-blue-600"
            checked={allShownSelected}
            onChange={() =>
              setSelected((s) => {
                const next = new Set(s);
                for (const c of shown) {
                  if (allShownSelected) next.delete(c.id);
                  else next.add(c.id);
                }
                return next;
              })
            }
          />
          全選{category === "全部" ? "" : `「${category}」`}（{shown.length}）
        </label>
        <span className="text-xs text-neutral-500 tabular-nums">已選 {chosen.length} 張</span>
        {msg && <span className="text-xs text-emerald-700">{msg}</span>}
        <div className="ml-auto flex gap-1.5">
          <button disabled={pending || !chosen.length} onClick={() => review(chosen, "approve")} className="btn-primary rounded-lg px-3 py-1.5 text-xs disabled:opacity-40">
            {pending ? "處理中…" : `上架所選（${chosen.length}）`}
          </button>
          <button disabled={pending || !chosen.length} onClick={() => review(chosen, "reject")} className="btn-soft rounded-lg px-3 py-1.5 text-xs disabled:opacity-40">
            退回所選
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {shown.map((c) => {
          const isOpen = open.has(c.id);
          const isSel = selected.has(c.id);
          return (
            <div key={c.id} className={cn("rounded-xl border p-3.5 transition", isSel ? "border-blue-300 bg-blue-50/70" : "border-blue-100 bg-blue-50/30")}>
              <div className="flex items-start gap-3">
                <input type="checkbox" checked={isSel} onChange={() => setSelected((s) => toggle(s, c.id))} className="size-4 mt-1 accent-blue-600 shrink-0" aria-label={`選取 ${c.name}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold rounded-full bg-white border border-blue-100 text-blue-700 px-2 py-0.5">{c.category}</span>
                    <span className="text-[15px] font-semibold text-neutral-900">{c.name}</span>
                  </div>
                  <p className="text-sm text-neutral-700 mt-1.5 leading-relaxed">{c.summary}</p>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-neutral-500">
                    <span className="truncate">來源：{c.source}</span>
                    <button type="button" onClick={() => setOpen((s) => toggle(s, c.id))} className="shrink-0 inline-flex items-center gap-0.5 text-blue-600 hover:underline">
                      {isOpen ? "收合" : "話術與特徵"} <ChevronDown size={12} className={cn("transition", isOpen && "rotate-180")} />
                    </button>
                  </div>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button disabled={pending} onClick={() => review([c.id], "approve")} className="btn-primary rounded-lg px-3 py-1.5 text-xs">
                    上架
                  </button>
                  <button disabled={pending} onClick={() => review([c.id], "reject")} className="btn-soft rounded-lg px-3 py-1.5 text-xs">
                    退回
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="ml-7 mt-3 space-y-3 text-sm">
                  <div className="grid md:grid-cols-2 gap-3">
                    <div>
                      <div className="text-xs font-semibold text-neutral-500">常見話術</div>
                      <ul className="list-disc pl-4 mt-1 text-neutral-700 space-y-0.5">
                        {c.tactics.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-neutral-500">關鍵特徵</div>
                      <ul className="list-disc pl-4 mt-1 text-neutral-700 space-y-0.5">
                        {c.redFlags.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-neutral-500">和正常情境的區別</div>
                    <p className="text-neutral-700 mt-1">{c.distinguish}</p>
                  </div>
                  <pre className="text-[13px] whitespace-pre-wrap font-sans bg-white border border-neutral-100 rounded-lg p-3 text-neutral-700">{c.example}</pre>
                  <div className="text-xs text-neutral-500">
                    <span className="font-mono text-neutral-400">{c.id}</span>
                    {c.sourceUrl && (
                      <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-0.5 text-blue-600 hover:underline">
                        原始資料 <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
