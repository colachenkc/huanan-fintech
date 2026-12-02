"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { RiskScoreCard } from "@/components/ui/risk-score-card";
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
  high: { icon: "🚨", title: "這很可能是詐騙", box: "bg-red-50 border-red-200", text: "text-red-900" },
  medium: { icon: "⚠️", title: "這段對話有可疑的地方", box: "bg-amber-50 border-amber-200", text: "text-amber-900" },
  low: { icon: "✅", title: "沒有發現明顯的詐騙跡象", box: "bg-emerald-50 border-emerald-200", text: "text-emerald-900" },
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
      <div className="space-y-4">
        {/* 給客戶看的儀表只顯示等級、不顯示分數 */}
        <RiskScoreCard title="AI 詐騙風險判斷" score={GAUGE[result.level]} level={result.level} hideNumber caption="依對話內容判斷" />
        <div className={`rounded-2xl border p-4 ${L.box} ${L.text}`}>
          <div className="text-lg font-semibold">
            {L.icon} {L.title}
          </div>
          {result.level !== "low" && result.scamType !== "無" && <div className="text-sm mt-1">手法類似「{result.scamType}」</div>}
          {result.accountMatch && result.level !== "low" && (
            <div className="text-sm mt-2 font-medium">對話中要求您轉入的帳號，就是這筆轉帳的收款帳號。</div>
          )}
          <p className="text-sm mt-2">{result.advice}</p>
        </div>

        {result.redFlags.length > 0 && (
          <div className="glass rounded-2xl p-4">
            <div className="text-sm font-medium mb-2">可疑的地方</div>
            <ul className="space-y-3">
              {result.redFlags.map((f, i) => (
                <li key={i} className="text-sm">
                  <div className="bg-slate-50 border-l-4 border-slate-300 px-3 py-1.5 text-slate-700">「{f.quote}」</div>
                  <div className="text-slate-600 mt-1">{f.reason}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {transferHeld && !cancelled && result.level !== "low" && (
          <button
            disabled={pending}
            onClick={() =>
              start(async () => {
                if (await cancelHeldAction(transferId!)) setCancelled(true);
              })
            }
            className="w-full bg-red-600 text-white rounded-xl py-3 text-sm font-medium disabled:opacity-50"
          >
            取消這筆轉帳
          </button>
        )}
        {cancelled && <p className="text-sm text-center text-emerald-700 bg-emerald-50 rounded-xl p-3">已取消這筆轉帳，款項不會被扣除。</p>}
        {transferHeld && !cancelled && (
          <p className="text-xs text-slate-500 text-center">分析結果已提供給審核專員，專員會盡快與您聯繫。</p>
        )}

        <div className="grid grid-cols-2 gap-2">
          <a href="tel:165" className="glass rounded-xl py-3 text-sm text-center">
            📞 撥打 165
          </a>
          <Link href="/" className="brand-gradient text-white rounded-xl py-3 text-sm text-center">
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
      className={`flex-1 py-2 text-xs rounded-lg ${mode === m ? "bg-white shadow-sm font-medium text-brand" : "text-slate-500"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex gap-1 bg-white/40 rounded-xl p-1">
        {tab("paste", "貼上文字")}
        {tab("file", "LINE 聊天記錄檔")}
        {tab("image", "截圖")}
      </div>

      <div className="glass rounded-2xl p-4">
        {mode === "paste" && (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={9}
            placeholder={"把對話複製貼上到這裡，例如：\n對方：老師這檔保證獲利，今天下午三點前要入金…"}
            className="w-full text-sm border border-slate-200 rounded-xl p-3"
          />
        )}
        {mode === "file" && (
          <div className="text-sm space-y-3">
            <p className="text-slate-600">
              在 LINE 聊天室的設定中選「傳送聊天記錄」，存成 .txt 檔後在這裡上傳。只會讀取最近的對話內容。
            </p>
            <label className="block border-2 border-dashed border-slate-200 rounded-xl p-4 text-center text-slate-500 cursor-pointer">
              {fileName ? `📄 ${fileName}（${text.length.toLocaleString()} 字）` : "點這裡選擇 .txt 檔"}
              <input type="file" accept=".txt,text/plain" className="hidden" onChange={(e) => onTxt(e.target.files?.[0])} />
            </label>
          </div>
        )}
        {mode === "image" && (
          <div className="text-sm space-y-3">
            <p className="text-slate-600">最多 3 張聊天截圖，請包含對方要求轉帳的部分。</p>
            <label className="block border-2 border-dashed border-slate-200 rounded-xl p-4 text-center text-slate-500 cursor-pointer">
              {images.length ? `已選 ${images.length} 張，點這裡重新選擇` : "點這裡選擇截圖"}
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => onImages(e.target.files)} />
            </label>
            {images.length > 0 && (
              <div className="flex gap-2">
                {images.map((img, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={i} src={img.preview} alt={`截圖 ${i + 1}`} className="h-24 rounded-lg border border-slate-200 object-cover" />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <label className="flex gap-2 text-xs text-slate-600 items-start">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
        <span>我同意將這段對話提供給安心銀行，用於本次防詐判斷，並由審核專員查看。</span>
      </label>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        disabled={!ready || pending}
        onClick={submit}
        className="w-full brand-gradient text-white rounded-xl py-3 text-sm font-medium disabled:opacity-40"
      >
        {pending ? "AI 分析中，約需 10–20 秒…" : "開始檢查"}
      </button>
    </div>
  );
}
