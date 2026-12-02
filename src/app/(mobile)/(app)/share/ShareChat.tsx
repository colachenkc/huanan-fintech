"use client";

import { AlertTriangle, CheckCircle2, FileText, ImagePlus, Phone, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { AGENT_NAME, IconTile } from "@/components/bank-ui";
import { RiskScoreCard } from "@/components/ui/risk-score-card";
import { cn } from "@/lib/utils";
import { analyzeChatAction, cancelHeldAction, type ShareResult } from "./actions";

// 客戶端不顯示分數，儀表弧長用代表值
const GAUGE = { low: 20, medium: 50, high: 88 } as const;

type Mode = "paste" | "file" | "image";

/** 截圖先在手機上縮小（最長邊 1600px、JPEG），減少上傳量 */
async function shrink(file: File): Promise<{ data: string; mediaType: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return { data: url.slice(url.indexOf(",") + 1), mediaType: "image/jpeg" };
}

const LEVEL = {
  high: { icon: ShieldAlert, tone: "red" as const, title: "這很可能是詐騙", box: "bg-red-50/90 border-red-200", text: "text-red-950" },
  medium: { icon: AlertTriangle, tone: "amber" as const, title: "這段對話有可疑的地方", box: "bg-amber-50/90 border-amber-200", text: "text-amber-950" },
  low: { icon: CheckCircle2, tone: "green" as const, title: "沒有發現明顯的詐騙跡象", box: "bg-emerald-50/90 border-emerald-200", text: "text-emerald-950" },
};

export default function ShareChat({ transferId, transferHeld }: { transferId?: string; transferHeld?: boolean }) {
  const [mode, setMode] = useState<Mode>("paste");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [images, setImages] = useState<{ data: string; mediaType: string; preview: string }[]>([]);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ShareResult | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [pending, start] = useTransition();

  const ready = agree && (mode === "image" ? images.length > 0 : mode === "file" ? Boolean(fileName) && text.trim().length > 0 : text.trim().length > 0);

  async function onTxt(file: File | undefined) {
    if (!file) return;
    setFileName(file.name);
    setText(await file.text());
  }

  async function onImages(files: FileList | null) {
    if (!files) return;
    const picked = [...files].slice(0, 3);
    const out = await Promise.all(picked.map(async (f) => ({ ...(await shrink(f)), preview: URL.createObjectURL(f) })));
    setImages(out);
  }

  function submit() {
    setError("");
    start(async () => {
      const r = await analyzeChatAction({
        source: mode,
        text: mode === "image" ? undefined : text,
        images: mode === "image" ? images.map(({ data, mediaType }) => ({ data, mediaType })) : undefined,
        transferId,
      });
      if (!r.ok) return setError(r.error);
      setResult(r.result);
    });
  }

  // ─────────── 結果 ───────────
  if (result) {
    const L = LEVEL[result.level];
    return (
      <div key="result" className="page-enter space-y-4">
        {/* 給客戶看的儀表只顯示等級、不顯示分數 */}
        <RiskScoreCard title={`${AGENT_NAME}的詐騙風險判斷`} score={GAUGE[result.level]} level={result.level} hideNumber caption="依對話內容判斷" />
        <section className={`rounded-3xl border p-5 ${L.box} ${L.text}`}>
          <div className="flex items-start gap-3">
            <IconTile icon={L.icon} tone={L.tone} size="sm" />
            <div className="min-w-0">
              <div className="text-[17px] font-semibold">{L.title}</div>
              {result.level !== "low" && result.scamType !== "無" && <div className="text-sm font-medium mt-1">手法類似「{result.scamType}」</div>}
              {result.accountMatch && result.level !== "low" && (
                <div className="text-sm font-semibold mt-2">對話中要求您轉入的帳號，就是這筆轉帳的收款帳號。</div>
              )}
              <p className="text-sm mt-2 leading-relaxed">{result.advice}</p>
            </div>
          </div>
        </section>

        {result.redFlags.length > 0 && (
          <section className="card p-5">
            <h2 className="text-[17px] font-semibold tracking-tight text-neutral-900 mb-3">可疑的地方</h2>
            <ul className="space-y-4">
              {result.redFlags.map((f, i) => (
                <li key={i}>
                  <div className="rounded-xl bg-neutral-50 border-l-4 border-red-300 px-3 py-2 text-[15px] text-neutral-800">「{f.quote}」</div>
                  <div className="text-sm text-neutral-600 mt-1.5 leading-relaxed">{f.reason}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {transferHeld && !cancelled && result.level !== "low" && (
          <button
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (await cancelHeldAction(transferId!)) setCancelled(true);
              })
            }
            className="w-full rounded-xl py-3.5 text-base font-semibold text-white bg-linear-to-br from-red-600 to-rose-500 border border-red-300 shadow-sm disabled:opacity-50"
          >
            取消這筆轉帳
          </button>
        )}
        {cancelled && <p className="text-[15px] font-medium text-center text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-2xl p-4">已取消這筆轉帳，款項不會被扣除。</p>}
        {transferHeld && !cancelled && <p className="text-sm text-neutral-600 text-center">分析結果已提供給審核專員，專員會盡快與您聯繫。</p>}

        <div className="grid grid-cols-2 gap-2">
          <a href="tel:165" className="btn-soft rounded-xl py-3 text-[15px] inline-flex items-center justify-center gap-1.5">
            <Phone size={16} /> 撥打 165
          </a>
          <Link href="/" className="btn-primary rounded-xl py-3 text-[15px] text-center">
            回首頁
          </Link>
        </div>
      </div>
    );
  }

  // ─────────── 輸入 ───────────
  const tab = (m: Mode, label: string) => (
    <button
      onClick={() => setMode(m)}
      className={cn("flex-1 py-2.5 text-sm font-semibold rounded-xl transition", mode === m ? "bg-white shadow-sm text-neutral-900" : "text-neutral-500")}
    >
      {label}
    </button>
  );
  const drop = "flex flex-col items-center gap-2 border-2 border-dashed border-neutral-300 rounded-2xl p-5 text-center text-[15px] font-semibold text-neutral-600 cursor-pointer hover:border-blue-300 hover:bg-blue-50/40 transition";

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-neutral-200/60 rounded-2xl p-1">
        {tab("paste", "貼上文字")}
        {tab("file", "LINE 記錄檔")}
        {tab("image", "截圖")}
      </div>

      <section className="card p-5">
        {mode === "paste" && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={9}
            placeholder={"把對話複製貼上到這裡，例如：\n對方：老師這檔保證獲利，今天下午三點前要入金…"}
            className="field leading-relaxed resize-none"
          />
        )}
        {mode === "file" && (
          <div className="space-y-3">
            <p className="text-sm text-neutral-600 leading-relaxed">在 LINE 聊天室的設定中選「傳送聊天記錄」，存成 .txt 檔後在這裡上傳。只會讀取最近的對話內容。</p>
            <label className={drop}>
              <FileText size={24} className="text-blue-500" />
              {fileName ? `${fileName}（${text.length.toLocaleString()} 字）` : "選擇 .txt 檔"}
              <input type="file" accept=".txt,text/plain" className="hidden" onChange={(e) => onTxt(e.target.files?.[0])} />
            </label>
          </div>
        )}
        {mode === "image" && (
          <div className="space-y-3">
            <p className="text-sm text-neutral-600">最多 3 張聊天截圖，請包含對方要求轉帳的部分。</p>
            <label className={drop}>
              <ImagePlus size={24} className="text-blue-500" />
              {images.length ? `已選 ${images.length} 張，點這裡重新選擇` : "選擇截圖"}
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onImages(e.target.files)} />
            </label>
            {images.length > 0 && (
              <div className="flex gap-2">
                {images.map((img, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={img.preview} alt={`截圖 ${i + 1}`} className="h-24 rounded-xl border border-neutral-200 object-cover" />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <label className="flex gap-2.5 text-sm text-neutral-700 items-start px-1 leading-relaxed">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 w-4 h-4 accent-blue-600" />
        <span>
          我同意提供這段對話給燈塔銀行，
          <br />
          用於防詐判斷與專員審核。
        </span>
      </label>

      {error && <p className="text-[15px] font-medium text-red-700 bg-red-50 border border-red-100 rounded-2xl p-4">{error}</p>}

      <button disabled={!ready || pending} onClick={submit} className="w-full btn-primary rounded-xl py-3.5 text-base disabled:opacity-40">
        {pending ? `${AGENT_NAME}正在看對話，約需 10 秒…` : "開始檢查"}
      </button>
    </div>
  );
}
