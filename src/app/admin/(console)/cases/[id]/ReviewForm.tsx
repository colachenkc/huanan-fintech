"use client";

import { useActionState, useState } from "react";
import { reviewAction } from "../../../actions";

const OPTIONS = [
  { v: "release", label: "放行", desc: "已聯繫客戶確認為本人正常交易，立即扣款", cls: "border-emerald-300 bg-emerald-50" },
  { v: "reject", label: "拒絕", desc: "不放行，款項不扣款（例如聯繫不上客戶、客戶決定取消）", cls: "border-slate-300 bg-slate-50" },
  { v: "confirm_fraud", label: "確認詐騙", desc: "不放行，並將收款帳戶列入警示帳戶，之後所有客戶都無法轉入", cls: "border-red-300 bg-red-50" },
];

export default function ReviewForm({ transferId }: { transferId: string }) {
  const [error, action, pending] = useActionState(reviewAction.bind(null, transferId), null);
  const [choice, setChoice] = useState("");
  return (
    <form action={action} className="space-y-3">
      {OPTIONS.map((o) => (
        <label key={o.v} className={`block border rounded-lg p-3 cursor-pointer ${choice === o.v ? o.cls : "border-slate-200"}`}>
          <input type="radio" name="action" value={o.v} className="mr-2" onChange={() => setChoice(o.v)} />
          <span className="text-sm font-medium">{o.label}</span>
          <div className="text-xs text-slate-500 mt-0.5 ml-5">{o.desc}</div>
        </label>
      ))}
      <textarea
        name="note"
        rows={3}
        placeholder="審核說明（例：已致電客戶，客戶表示是 LINE 投資老師要求匯款）"
        className="w-full border border-slate-300 rounded-lg p-2 text-sm"
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button disabled={pending || !choice} className="w-full bg-slate-900 text-white rounded-lg py-2 text-sm disabled:opacity-40">
        {pending ? "處理中…" : "送出審核"}
      </button>
    </form>
  );
}
