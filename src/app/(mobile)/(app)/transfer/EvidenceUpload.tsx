"use client";

// 新收款人信任確認：客戶回答「和收款人不熟」時，請他上傳和對方的對話截圖給小燈判讀（可略過，略過會提高風險分數）
import { AlertTriangle, CheckCircle2, ImagePlus, Loader2, ShieldAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { AGENT_NAME } from "@/components/bank-ui";
import { shrinkImage } from "@/lib/image";
import { cn } from "@/lib/utils";
import { analyzeChatAction, type ShareResult } from "../share/actions";

export type Evidence = { kind: "uploaded"; result: ShareResult } | { kind: "skipped" } | null;

const RESULT = {
  low: { icon: CheckCircle2, cls: "bg-emerald-50 border-emerald-200 text-emerald-900", title: "沒有發現明顯的詐騙跡象" },
  medium: { icon: AlertTriangle, cls: "bg-amber-50 border-amber-200 text-amber-950", title: "對話有可疑的地方" },
  high: { icon: ShieldAlert, cls: "bg-red-50 border-red-200 text-red-950", title: "這段對話很像詐騙" },
};

export default function EvidenceUpload({ transferId, value, onChange }: { transferId: string; value: Evidence; onChange: (v: Evidence) => void }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    startTransition(async () => {
      try {
        const images = await Promise.all([...files].slice(0, 3).map(shrinkImage));
        const r = await analyzeChatAction({ source: "image", images, transferId });
        if (!r.ok) return setError(r.error);
        onChange({ kind: "uploaded", result: r.result });
      } catch {
        setError("圖片讀取失敗，請換一張截圖");
      }
    });
  }

  const picker = (label: string, primary: boolean) => (
    <label
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold cursor-pointer",
        primary ? "btn-primary" : "text-blue-600",
        pending && "pointer-events-none opacity-50",
      )}
    >
      <ImagePlus size={16} /> {label}
      <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
    </label>
  );

  return (
    <div className="mt-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
      <p className="text-[15px] font-semibold text-neutral-900">請上傳您和對方的對話截圖</p>
      <p className="text-[13px] text-neutral-600 mt-1 leading-relaxed">
        LINE、Messenger、簡訊截圖都可以，
        <br />
        {AGENT_NAME}幫您看看有沒有詐騙的跡象。
      </p>

      {pending ? (
        <div className="mt-3 flex items-center gap-2 text-sm font-medium text-blue-700">
          <Loader2 size={16} className="animate-spin" /> {AGENT_NAME}正在看對話，約 10 秒…
        </div>
      ) : value?.kind === "uploaded" ? (
        <UploadedResult result={value.result} reupload={picker("重新上傳", false)} />
      ) : value?.kind === "skipped" ? (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm text-neutral-600">已略過，這筆轉帳會做較嚴格的檢查</span>
          {picker("改為上傳", false)}
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2">
          {picker("選擇截圖", true)}
          <button type="button" onClick={() => onChange({ kind: "skipped" })} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-neutral-500 hover:text-neutral-700">
            略過，不上傳
          </button>
        </div>
      )}
      {error && <p className="text-sm font-medium text-red-600 mt-2">{error}</p>}
    </div>
  );
}

function UploadedResult({ result, reupload }: { result: ShareResult; reupload: React.ReactNode }) {
  const m = RESULT[result.level];
  return (
    <div className={cn("mt-3 rounded-xl border p-3", m.cls)}>
      <div className="flex items-center gap-2 text-sm font-semibold">
        <m.icon size={16} /> {m.title}
        {result.level !== "low" && result.scamType && <span className="font-normal opacity-75">・{result.scamType}</span>}
      </div>
      {result.level !== "low" && <p className="text-[13px] mt-1.5 leading-relaxed">{result.advice}</p>}
      <div className="-mb-1 -ml-3.5 mt-1">{reupload}</div>
    </div>
  );
}
