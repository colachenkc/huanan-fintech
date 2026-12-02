"use client";

// 桌機 Demo 右側欄「小燈幕後看板」：每 1.5 秒讀取目前客戶最近的轉帳評分與對話判讀，讓評審看到客戶端看不到的判斷過程
import { CheckCircle2, Clock3, MessageSquareText, PauseCircle, ShieldX } from "lucide-react";
import { useEffect, useState } from "react";
import { AgentAvatar } from "@/components/bank-ui";
import { cn } from "@/lib/utils";
import type { LiveSnapshot } from "@/server/live";

type Data = LiveSnapshot & { user: { name: string; age: number } | null };
type Level = "low" | "medium" | "high";

const LEVEL: Record<Level, { label: string; cls: string; bar: string }> = {
  low: { label: "低風險", cls: "bg-emerald-50 text-emerald-700 border-emerald-200", bar: "bg-emerald-500" },
  medium: { label: "中風險", cls: "bg-amber-50 text-amber-800 border-amber-200", bar: "bg-amber-500" },
  high: { label: "高風險", cls: "bg-red-50 text-red-700 border-red-200", bar: "bg-red-500" },
};
const GUARD_NAME: Record<string, string> = { watchlist: "警示帳戶", limit: "轉帳限額", balance: "餘額不足", validation: "資料檢查", recipient: "收款帳戶" };

function LevelPill({ level }: { level: Level }) {
  return <span className={cn("text-[11px] font-semibold rounded-full border px-2 py-0.5", LEVEL[level].cls)}>{LEVEL[level].label}</span>;
}

/** 0–100 的分數條，標出中（35）與高（60）風險門檻 */
function ScoreBar({ score, level }: { score: number; level: Level }) {
  return (
    <div className="relative h-2 rounded-full bg-neutral-100 mt-2">
      <div className={cn("h-full rounded-full transition-all duration-700", LEVEL[level].bar)} style={{ width: `${Math.min(100, score)}%` }} />
      <span className="absolute top-[-3px] h-[14px] w-px bg-neutral-400" style={{ left: "35%" }} />
      <span className="absolute top-[-3px] h-[14px] w-px bg-neutral-400" style={{ left: "60%" }} />
    </div>
  );
}

function Step({ n, title, active, done, children }: { n: number; title: string; active?: boolean; done?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative pl-8 pb-4 last:pb-0">
      <span className="absolute left-[11px] top-6 bottom-0 w-px bg-neutral-200" />
      <span
        className={cn(
          "absolute left-0 top-0 grid place-items-center w-6 h-6 rounded-full text-[11px] font-bold",
          done ? "bg-blue-600 text-white" : active ? "bg-blue-100 text-blue-700 ring-4 ring-blue-500/10" : "bg-neutral-100 text-neutral-400",
        )}
      >
        {n}
      </span>
      <div className={cn("text-[13px] font-semibold", done || active ? "text-neutral-900" : "text-neutral-400")}>{title}</div>
      <div className="mt-1">{children}</div>
    </li>
  );
}

function Waiting({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-neutral-500">
      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
      {text}
    </div>
  );
}

function TransferView({ t }: { t: NonNullable<Data["transfer"]> }) {
  const p = t.preview;
  const c = t.confirm;
  const asked = p?.careQuestions?.length ?? 0;
  const decided = ["completed", "held", "rejected"].includes(t.status);
  return (
    <section className="rounded-2xl bg-white border border-neutral-100 shadow-sm p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-neutral-900">轉帳評分</div>
        <div className="text-xs text-neutral-500 tabular-nums">
          NT$&nbsp;{t.amount.toLocaleString()} → {t.toBank}-{t.toAccount}
        </div>
      </div>

      {t.blockedBy ? (
        <div className="mt-3 rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-800">
          <div className="font-semibold flex items-center gap-1.5">
            <ShieldX size={16} /> {GUARD_NAME[t.blockedBy.guard] ?? t.blockedBy.guard}：直接阻擋
          </div>
          <p className="text-[13px] mt-1">{t.blockedBy.reason}</p>
        </div>
      ) : (
        <ol className="mt-3">
          <Step n={1} title="按下「下一步」・金流評分" done={Boolean(p)}>
            {p && (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tabular-nums">{p.score}</span>
                  <span className="text-xs text-neutral-500">分</span>
                  <LevelPill level={p.level} />
                </div>
                <ScoreBar score={p.score} level={p.level} />
                <ul className="mt-2 space-y-0.5 text-[13px]">
                  {p.factors.slice(0, 5).map((f) => (
                    <li key={f.key} className="flex gap-2">
                      <span className={cn("w-8 shrink-0 tabular-nums font-semibold", f.points > 0 ? "text-red-600" : "text-emerald-600")}>
                        {f.points > 0 ? "+" : ""}
                        {f.points}
                      </span>
                      <span className="text-neutral-700">{f.label}</span>
                    </li>
                  ))}
                  {p.factors.length === 0 && <li className="text-neutral-500">沒有異常因素</li>}
                </ul>
              </>
            )}
          </Step>

          <Step n={2} title={asked ? `小燈關懷提問（${asked} 題）` : "小燈關懷提問"} active={asked > 0 && !c} done={Boolean(c?.care?.length)}>
            {!asked ? (
              <p className="text-xs text-neutral-400">低風險，不打擾客戶</p>
            ) : c?.care ? (
              <ul className="space-y-1 text-[13px]">
                {c.care.map((a) => (
                  <li key={a.question} className="flex gap-2">
                    <span className={cn("w-8 shrink-0 tabular-nums font-semibold", a.points > 0 ? "text-red-600" : a.points < 0 ? "text-emerald-600" : "text-neutral-400")}>
                      {a.points > 0 ? "+" : ""}
                      {a.points || "0"}
                    </span>
                    <span className="text-neutral-700">
                      {a.question.replace(/？$/, "")}：<b className="font-semibold">{a.answer}</b>
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Waiting text="等待客戶回答…" />
            )}
          </Step>

          <Step n={3} title="輸入驗證碼・最終決定" active={!decided && Boolean(p)} done={decided}>
            {c && decided ? (
              <>
                <div className="flex items-baseline gap-2 text-sm">
                  {c.scoreBeforeCare !== undefined && c.scoreBeforeCare !== c.score && (
                    <span className="text-neutral-400 tabular-nums line-through">{c.scoreBeforeCare}</span>
                  )}
                  <span className="text-2xl font-semibold tabular-nums">{c.score}</span>
                  <span className="text-xs text-neutral-500">分</span>
                  <LevelPill level={c.level} />
                </div>
                <ScoreBar score={c.score} level={c.level} />
                <div
                  className={cn(
                    "mt-2.5 rounded-xl p-2.5 text-[13px] font-semibold flex items-center gap-1.5",
                    t.status === "completed" ? "bg-emerald-50 text-emerald-800" : t.status === "held" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-800",
                  )}
                >
                  {t.status === "completed" ? <CheckCircle2 size={16} /> : t.status === "held" ? <PauseCircle size={16} /> : <ShieldX size={16} />}
                  {t.status === "completed"
                    ? c.level === "medium"
                      ? "放行，列入後台觀察名單"
                      : "放行"
                    : t.status === "held"
                      ? "暫停，不扣款，交給專員審核"
                      : "拒絕"}
                </div>
              </>
            ) : t.status === "cancelled" ? (
              <p className="text-xs text-neutral-500">客戶取消了這筆轉帳</p>
            ) : (
              p && <Waiting text="等待客戶輸入驗證碼…" />
            )}
          </Step>
        </ol>
      )}
    </section>
  );
}

const ACCOUNT_CHECK = { match: "對話要求轉入的就是這筆的收款帳號", mismatch: "對話中的帳號和收款帳號不同", none: "對話中沒有帳號", "n/a": "未比對帳號" };

function ChatView({ c }: { c: NonNullable<Data["chat"]> }) {
  return (
    <section className="rounded-2xl bg-white border border-neutral-100 shadow-sm p-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-neutral-900 flex items-center gap-1.5">
          <MessageSquareText size={15} /> 對話判讀
        </div>
        <div className="text-xs text-neutral-500">{(c.latencyMs / 1000).toFixed(1)} 秒</div>
      </div>
      <div className="flex items-baseline gap-2 mt-2">
        <span className="text-2xl font-semibold tabular-nums">{c.riskScore}</span>
        <span className="text-xs text-neutral-500">分</span>
        <LevelPill level={c.riskLevel} />
        {c.scamType !== "無" && <span className="text-[13px] font-semibold text-neutral-800">{c.scamType}</span>}
      </div>
      <p className={cn("text-[13px] mt-1.5", c.accountCheck === "match" ? "text-red-700 font-semibold" : "text-neutral-600")}>{ACCOUNT_CHECK[c.accountCheck]}</p>

      {c.retrieved.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] font-semibold text-neutral-500">從知識庫找到最像的手法卡（RAG）</div>
          <ul className="mt-1 space-y-1">
            {c.retrieved.map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-[13px]">
                <span className="flex-1 truncate text-neutral-700">
                  {r.kind === "benign" && <span className="text-emerald-700">［正常］</span>}
                  {r.name}
                </span>
                <span className="w-14 h-1.5 rounded-full bg-neutral-100 overflow-hidden">
                  <span className="block h-full bg-blue-500" style={{ width: `${Math.min(100, r.score * 250)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {c.redFlags.length > 0 && (
        <div className="mt-3">
          <div className="text-[11px] font-semibold text-neutral-500">逐字比對原文的可疑語句</div>
          <ul className="mt-1 space-y-1.5">
            {c.redFlags.map((f) => (
              <li key={f.quote} className="text-[13px]">
                <span className="text-neutral-800">「{f.quote}」</span>
                <span className={cn("ml-1 text-[11px] font-semibold", f.verified ? "text-emerald-700" : "text-neutral-400")}>{f.verified ? "✓ 已核對" : "未核對"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export default function LivePanel() {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      // 看板只在寬螢幕顯示；手機或分頁在背景時不輪詢
      if (document.hidden || !window.matchMedia("(min-width: 1280px)").matches) return;
      try {
        const res = await fetch("/api/live", { cache: "no-store" });
        if (res.ok && alive) setData(await res.json());
      } catch {
        // 網路暫時不穩就等下一次
      }
    };
    load();
    const timer = setInterval(load, 1500);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  const t = data?.transfer;
  const c = data?.chat;
  // 較新的事件排在上面
  const chatFirst = Boolean(c && (!t || c.createdAt > t.createdAt));

  return (
    <div className="h-full flex flex-col rounded-[28px] bg-white/60 backdrop-blur-xl border border-white shadow-xl shadow-blue-900/5 p-5">
      <div className="flex items-center gap-3">
        <AgentAvatar />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-base font-semibold text-neutral-900">小燈幕後看板</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-red-600 bg-red-50 rounded-full px-1.5 py-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> LIVE
            </span>
          </div>
          <p className="text-xs text-neutral-500">客戶看不到的這一面：系統即時的判斷過程</p>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto mt-4 space-y-3 -mx-1 px-1">
        {!data ? (
          <Waiting text="連線中…" />
        ) : !data.user ? (
          <Idle text="在手機上登入 Demo 帳號後，這裡會即時顯示小燈的判斷。" />
        ) : !t && !c ? (
          <Idle text={`等待 ${data.user.name} 的下一筆轉帳或對話分享…`} />
        ) : (
          <>
            {chatFirst && c && <ChatView key={c.id} c={c} />}
            {t && <TransferView key={t.id} t={t} />}
            {!chatFirst && c && <ChatView key={c.id} c={c} />}
          </>
        )}
      </div>

      {data?.user && (
        <div className="pt-3 mt-3 border-t border-neutral-200/70 text-xs text-neutral-500 flex items-center gap-1.5">
          <Clock3 size={13} /> 顯示 {data.user.name}（{data.user.age} 歲）最近 30 分鐘的紀錄
        </div>
      )}
    </div>
  );
}

function Idle({ text }: { text: string }) {
  return (
    <div className="h-full grid place-items-center text-center px-6">
      <div>
        <div className="mx-auto w-12 h-12 rounded-full bg-blue-50 grid place-items-center">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
        </div>
        <p className="text-sm text-neutral-500 mt-3 leading-relaxed">{text}</p>
      </div>
    </div>
  );
}
