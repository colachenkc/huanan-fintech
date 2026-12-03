"use client";

// 桌機 Demo 左側：防詐流程圖（客戶轉帳 → 警示帳戶 → 金流評分 → 關懷提問 → AI Agent 判讀 → 綜合判斷 → 專員審核）
// 版面參考節點式 workflow 圖（點狀格線、白色節點卡片、連接線上流動的光點），顏色沿用燈塔銀行的藍色系
// 和右側「小燈幕後看板」共用即時資料：客戶操作到哪一步，流程圖就亮到哪一步
import {
  ArrowLeftRight,
  BrainCircuit,
  Gauge,
  HeartHandshake,
  RotateCcw,
  Scale,
  ShieldBan,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";
import { useLive, type LiveData } from "./useLive";

type NodeId = "transfer" | "watchlist" | "score" | "care" | "agent" | "decide" | "review";
type Tone = "blue" | "green" | "amber" | "red" | "neutral";

interface FlowNode {
  id: NodeId;
  icon: LucideIcon;
  title: string;
  desc: string;
  tag?: string;
  /** 往右分岔的結果（例如「命中 → 直接阻擋」） */
  branch?: { label: string; tone: Tone };
}

const NODES: FlowNode[] = [
  { id: "transfer", icon: ArrowLeftRight, title: "客戶發起轉帳", desc: "App 輸入金額與收款帳號" },
  { id: "watchlist", icon: ShieldBan, title: "警示帳戶比對", desc: "165 通報與本行確認的詐騙帳戶", branch: { label: "命中 → 直接阻擋", tone: "red" } },
  { id: "score", icon: Gauge, title: "金流評分", desc: "比對客戶自己的習慣，0–100 分", branch: { label: "低風險 → 直接放行", tone: "green" } },
  { id: "care", icon: HeartHandshake, title: "小燈關懷提問", desc: "熟不熟收款人、有沒有人教操作" },
  { id: "agent", icon: BrainCircuit, title: "AI Agent 判讀", desc: "檢索 165 手法卡，逐字核對證據", tag: "RAG" },
  { id: "decide", icon: Scale, title: "綜合判斷", desc: "回答與判讀加進總分，≥ 60 暫停", branch: { label: "未達 60 → 放行", tone: "green" } },
  { id: "review", icon: UserCheck, title: "專員審核", desc: "AI 建議＋證據，放行／拒絕／確認詐騙" },
];

const TONE: Record<Tone, string> = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
  neutral: "bg-neutral-50 text-neutral-500 border-neutral-200",
};
const LEVEL: Record<string, { label: string; tone: Tone }> = {
  low: { label: "低風險", tone: "green" },
  medium: { label: "中風險", tone: "amber" },
  high: { label: "高風險", tone: "red" },
};

interface NodeState {
  reached: boolean;
  badge?: { text: string; tone: Tone };
}
interface FlowState {
  live: boolean; // 有正在進行的轉帳
  nodes: Partial<Record<NodeId, NodeState>>;
  branch: Partial<Record<NodeId, boolean>>; // 哪個分岔是這筆轉帳實際走的
}

/** 把即時資料換算成「流程走到哪一步」 */
function flowState(d: LiveData | null): FlowState {
  const t = d?.transfer;
  const c = d?.chat;
  if (!t) return { live: false, nodes: {}, branch: {} };
  const nodes: FlowState["nodes"] = { transfer: { reached: true, badge: { text: `NT$ ${t.amount.toLocaleString()}`, tone: "blue" } } };
  const branch: FlowState["branch"] = {};
  if (t.blockedBy?.guard === "watchlist") {
    nodes.watchlist = { reached: true, badge: { text: "命中", tone: "red" } };
    branch.watchlist = true;
    return { live: true, nodes, branch };
  }
  nodes.watchlist = { reached: true, badge: { text: "未命中", tone: "green" } };
  const p = t.preview;
  if (!p) return { live: true, nodes, branch };
  nodes.score = { reached: true, badge: { text: `${p.score} 分・${LEVEL[p.level].label}`, tone: LEVEL[p.level].tone } };

  const f = t.confirm;
  const asked = (p.careQuestions?.length ?? 0) > 0;
  if (!asked && p.level === "low") {
    if (t.status === "completed") branch.score = true;
    return { live: true, nodes, branch };
  }
  if (asked) {
    const pts = f?.care?.reduce((s, a) => s + a.points, 0) ?? 0;
    nodes.care = { reached: true, badge: f?.care ? { text: `已回答 ${pts >= 0 ? "+" : ""}${pts}`, tone: pts > 0 ? "amber" : "green" } : { text: "等待回答", tone: "neutral" } };
  }
  // 對話判讀：客戶在驗證碼頁上傳截圖，或轉帳後分享對話
  const chatForThis = c && c.createdAt >= t.createdAt;
  if (chatForThis) nodes.agent = { reached: true, badge: { text: `${LEVEL[c.riskLevel].label}${c.scamType && c.scamType !== "無" ? `・${c.scamType}` : ""}`, tone: LEVEL[c.riskLevel].tone } };
  if (f) {
    nodes.decide = { reached: true, badge: { text: `${f.score} 分・${LEVEL[f.level].label}`, tone: LEVEL[f.level].tone } };
    if (t.status === "held") nodes.review = { reached: true, badge: { text: "待專員審核", tone: "amber" } };
    else if (t.status === "rejected") nodes.review = { reached: true, badge: { text: "已拒絕", tone: "red" } };
    else if (t.status === "completed") {
      // 審核後放行的會有 completed，但也可能是未達 60 直接放行
      if (f.level === "high") nodes.review = { reached: true, badge: { text: "專員放行", tone: "green" } };
      else branch.decide = true;
    }
  }
  return { live: true, nodes, branch };
}

/** 節點之間的連接線：中央一條線＋流動光點；有分岔時往右畫虛線到結果標籤 */
function Connector({ active, idle, branch, branchOn }: { active: boolean; idle: boolean; branch?: FlowNode["branch"]; branchOn?: boolean }) {
  const reduce = useReducedMotion();
  const color = active ? "#3b82f6" : "#bfdbfe";
  const flowing = !reduce && (active || idle);
  return (
    <div className={cn("relative shrink-0", branch ? "h-[34px] [@media(min-height:860px)]:h-[38px]" : "flex-1 min-h-[14px] max-h-[34px]")}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <line x1="24" x2="24" y1="0" y2="100%" stroke={color} strokeWidth={active ? 2 : 1.6} strokeLinecap="round" />
        {flowing && (
          <motion.line
            x1="24"
            x2="24"
            y1="0"
            y2="100%"
            stroke={active ? "#93c5fd" : "#60a5fa"}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="6 30"
            animate={{ strokeDashoffset: [36, 0] }}
            transition={{ duration: active ? 0.9 : 1.6, repeat: Infinity, ease: "linear" }}
            opacity={active ? 1 : 0.8}
          />
        )}
        {branch && (
          <>
            <motion.path
              d="M 24 8 C 24 22, 42 21, 58 21"
              stroke={branchOn ? (branch.tone === "red" ? "#ef4444" : "#10b981") : "#cbd5e1"}
              strokeWidth={branchOn ? 2 : 1.4}
              strokeDasharray="4 4"
              fill="none"
              strokeLinecap="round"
              animate={!reduce ? { strokeDashoffset: [0, -16] } : undefined}
              transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
            />
            <circle cx="24" cy="8" r="3" fill="white" stroke={color} strokeWidth="1.6" />
          </>
        )}
      </svg>
      {branch && (
        <span
          className={cn(
            "absolute left-[62px] top-[12px] text-[11px] font-semibold rounded-full border px-2 py-0.5 whitespace-nowrap transition",
            branchOn ? cn(TONE[branch.tone], "shadow-sm ring-2 ring-offset-0", branch.tone === "red" ? "ring-red-200" : "ring-emerald-200") : "bg-white/90 text-neutral-500 border-neutral-200",
          )}
        >
          {branch.label}
        </span>
      )}
    </div>
  );
}

function Node({ n, state, dim }: { n: FlowNode; state?: NodeState; dim: boolean }) {
  const on = Boolean(state?.reached);
  return (
    <motion.div
      layout
      className={cn(
        "relative z-10 shrink-0 flex items-center gap-2.5 rounded-2xl border bg-white px-2.5 py-1.5 [@media(min-height:860px)]:py-2 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_20px_-8px_rgba(30,64,175,0.15)] transition-all duration-300",
        on ? "border-blue-300 ring-2 ring-blue-400/30" : "border-white",
        dim && "opacity-55",
      )}
    >
      <span
        className={cn(
          "grid place-items-center size-[26px] shrink-0 rounded-lg transition-colors duration-300 ml-[0px]",
          on ? "bg-linear-to-br from-blue-500 to-blue-300 text-white shadow-sm shadow-blue-500/30" : "bg-blue-50 text-blue-600",
        )}
      >
        <n.icon size={15} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[13.5px] font-semibold text-neutral-900 tracking-tight">{n.title}</span>
          {n.tag && <span className="text-[10px] font-bold rounded bg-indigo-50 text-indigo-600 px-1 py-px">{n.tag}</span>}
          {state?.badge && (
            <motion.span
              key={state.badge.text}
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              className={cn("ml-auto text-[10.5px] font-semibold rounded-full border px-1.5 py-px whitespace-nowrap", TONE[state.badge.tone])}
            >
              {state.badge.text}
            </motion.span>
          )}
        </div>
        <p className="text-[11.5px] text-neutral-500 truncate">{n.desc}</p>
      </div>
    </motion.div>
  );
}

export default function FlowDiagram() {
  const data = useLive();
  const s = flowState(data);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      {NODES.map((n, i) => {
        const next = NODES[i + 1];
        // 連接線亮起：下一步已經走到
        const active = Boolean(next && s.nodes[next.id]?.reached);
        return (
          <div key={n.id} className={cn("flex flex-col", next && !n.branch && "flex-1")}>
            <Node n={n} state={s.nodes[n.id]} dim={s.live && !s.nodes[n.id]?.reached} />
            {next && <Connector active={active} idle={!s.live} branch={n.branch} branchOn={s.branch[n.id]} />}
            {!next && n.branch && <Connector active={false} idle={!s.live} branch={n.branch} branchOn={s.branch[n.id]} />}
          </div>
        );
      })}
      {/* 回饋：確認詐騙的帳戶加入警示名單，之後所有客戶都轉不進去 */}
      <div className="mt-2 shrink-0 flex items-center gap-1.5 rounded-xl border border-dashed border-blue-200 bg-blue-50/60 px-2.5 py-1.5 text-[11.5px] text-blue-800 whitespace-nowrap">
        <RotateCcw size={13} className="shrink-0" />
        確認詐騙的帳戶列入警示名單，回到第 2 步攔截
      </div>
    </div>
  );
}
