import type { Decision } from "@/server/transfer/types";

export const GUARD_LABEL: Record<string, string> = {
  validation: "格式檢查",
  recipient: "收款帳戶驗證",
  watchlist: "警示帳戶比對",
  balance: "餘額檢查",
  limit: "轉帳限額",
  behavior: "行為異常偵測（舊）",
  risk: "金流風險評分",
  chat: "對話分析（客戶分享）",
};

const DECISION_STYLE: Record<Decision, string> = {
  allow: "bg-emerald-100 text-emerald-700",
  challenge: "bg-sky-100 text-sky-700",
  hold: "bg-amber-100 text-amber-800",
  block: "bg-red-100 text-red-700",
};
const DECISION_LABEL: Record<Decision, string> = { allow: "通過", challenge: "需確認", hold: "暫停", block: "阻擋" };

export function DecisionBadge({ d }: { d: Decision }) {
  return <span className={`text-xs rounded px-1.5 py-0.5 font-medium ${DECISION_STYLE[d]}`}>{DECISION_LABEL[d]}</span>;
}

export const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  held: { label: "待審核", cls: "bg-amber-100 text-amber-800" },
  completed: { label: "已放行", cls: "bg-emerald-100 text-emerald-700" },
  rejected: { label: "已拒絕", cls: "bg-red-100 text-red-700" },
  cancelled: { label: "已取消", cls: "bg-slate-100 text-slate-500" },
  pending_otp: { label: "等待 OTP", cls: "bg-slate-100 text-slate-500" },
};

export const REVIEW_LABEL: Record<string, string> = { release: "放行", reject: "拒絕", confirm_fraud: "確認詐騙" };

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_LABEL[status] ?? { label: status, cls: "bg-slate-100" };
  return <span className={`text-xs rounded-full px-2 py-0.5 font-semibold ${s.cls}`}>{s.label}</span>;
}

export function Panel({ title, children, right }: { title?: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="card rounded-2xl!">
      {title && (
        <div className="flex items-center px-5 pt-4 pb-3 border-b border-neutral-100">
          <h2 className="text-base font-semibold tracking-tight text-neutral-900">{title}</h2>
          <div className="ml-auto">{right}</div>
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function fmt(iso: string) {
  return new Date(iso).toLocaleString("zh-TW", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Taipei" });
}
