"use client";

import { AlertTriangle, CheckCircle2, PauseCircle, Plus, ShieldAlert, Undo2, XCircle } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { AGENT_NAME, AgentAvatar, IconTile, PageTitle, Tag } from "@/components/bank-ui";
import { OWN_BANK, bankName, ntd } from "@/lib/banks";
import { cn } from "@/lib/utils";
import { cancelTransferAction, confirmTransferAction, startTransferAction, type RiskNotice, type TransferView } from "./actions";
import EvidenceUpload, { type Evidence } from "./EvidenceUpload";

interface AccountOpt {
  accountNo: string;
  type: string;
  balance: number;
}
interface PayeeOpt {
  id: string;
  bankCode: string;
  accountNo: string;
  name: string;
  nickname: string | null;
  designated: boolean;
}
interface Limits {
  nonDesignated: { single: number; daily: number; monthly: number };
  designated: { single: number; daily: number };
}

type Step = { kind: "form" } | { kind: "confirm"; transfer: TransferView; sms: string; notice?: RiskNotice } | { kind: "result"; transfer: TransferView };

const LABEL = "text-sm font-semibold text-neutral-700";

function Steps({ current }: { current: 1 | 2 | 3 }) {
  const items = ["填寫資料", "簡訊驗證", "完成"];
  return (
    <ol className="flex items-center gap-2 px-1">
      {items.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const on = n === current;
        return (
          <li key={label} className="flex items-center gap-2 flex-1 last:flex-none">
            <span
              className={cn(
                "grid place-items-center w-6 h-6 rounded-full text-xs font-bold shrink-0",
                on ? "bg-linear-to-br from-blue-500 to-blue-300 text-white shadow-sm shadow-blue-500/30" : done ? "bg-blue-100 text-blue-600" : "bg-neutral-200 text-neutral-500",
              )}
            >
              {n}
            </span>
            <span className={cn("text-[13px] font-semibold whitespace-nowrap", on ? "text-neutral-900" : "text-neutral-500")}>{label}</span>
            {n < 3 && <span className="h-px flex-1 bg-neutral-200" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function TransferFlow({
  accounts,
  payees,
  banks,
  limits,
  initialPayeeId,
}: {
  accounts: AccountOpt[];
  payees: PayeeOpt[];
  banks: { code: string; name: string }[];
  limits: Limits;
  initialPayeeId?: string;
}) {
  const initialPayee = payees.find((p) => p.id === initialPayeeId);
  const [step, setStep] = useState<Step>({ kind: "form" });
  const [fromAccount, setFromAccount] = useState(accounts[0]?.accountNo ?? "");
  const [payeeId, setPayeeId] = useState<string | "new">(initialPayee?.id ?? (payees[0]?.id ?? "new"));
  const [manual, setManual] = useState({ toBank: OWN_BANK.code, toAccount: "", toName: "" });
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [otp, setOtp] = useState("");
  const [care, setCare] = useState<Record<string, string>>({}); // 小燈關懷提問的回答
  const [evidence, setEvidence] = useState<Evidence>(null); // 回答「和收款人不熟」時上傳的對話截圖（或略過）
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const payee = payees.find((p) => p.id === payeeId);
  const from = accounts.find((a) => a.accountNo === fromAccount);
  const designated = Boolean(payee?.designated);
  const limit = designated ? limits.designated.single : limits.nonDesignated.single;

  // 換步驟時捲回頂端（否則會停在「下一步」按鈕的位置，看不到上方的簡訊與風險提醒）
  function go(next: Step) {
    setStep(next);
    document.querySelector("main")?.scrollTo({ top: 0 });
  }

  function submit() {
    setError("");
    const target = payee ? { toBank: payee.bankCode, toAccount: payee.accountNo, toName: payee.name } : manual;
    startTransition(async () => {
      const r = await startTransferAction({ fromAccount, ...target, amount: Number(amount), memo });
      if (!r.ok) return setError(r.error);
      if (r.transfer.status !== "pending_otp") return go({ kind: "result", transfer: r.transfer });
      setOtp("");
      setCare({});
      setEvidence(null);
      go({ kind: "confirm", transfer: r.transfer, sms: r.simulatedSms ?? "", notice: r.notice });
    });
  }

  function confirm(t: TransferView, needEvidence: boolean) {
    setError("");
    startTransition(async () => {
      const r = await confirmTransferAction(t.id, otp, care, needEvidence && evidence ? evidence.kind : undefined);
      if (!r.ok) return setError(r.error);
      go({ kind: "result", transfer: r.transfer });
    });
  }

  function reset() {
    go({ kind: "form" });
    setAmount("");
    setMemo("");
    setError("");
  }

  // ─────────── 結果 ───────────
  if (step.kind === "result") {
    const t = step.transfer;
    const meta = {
      completed: { icon: CheckCircle2, tone: "green" as const, title: "轉帳成功", color: "text-emerald-700" },
      held: { icon: PauseCircle, tone: "amber" as const, title: "交易審核中", color: "text-amber-700" },
      rejected: { icon: XCircle, tone: "red" as const, title: "交易未完成", color: "text-red-700" },
      cancelled: { icon: Undo2, tone: "neutral" as const, title: "交易已取消", color: "text-neutral-700" },
    }[t.status as "completed" | "held" | "rejected" | "cancelled"] ?? { icon: CheckCircle2, tone: "neutral" as const, title: t.status, color: "" };
    return (
      <div key="result" className="page-enter px-4 pt-6 pb-6 space-y-4">
        <Steps current={3} />
        <section className="card p-6 text-center">
          <div className="flex justify-center">
            <IconTile icon={meta.icon} tone={meta.tone} size="lg" />
          </div>
          <h2 className={`text-xl font-semibold mt-4 ${meta.color}`}>{meta.title}</h2>
          <div className="text-[36px] leading-none font-semibold tracking-tight tabular-nums mt-3 text-neutral-900">{ntd(t.amount)}</div>
          {t.statusReason && <p className="text-[15px] text-neutral-700 mt-4 bg-neutral-50 border border-neutral-100 rounded-2xl p-4 text-left leading-relaxed">{t.statusReason}</p>}
        </section>
        {/* 在驗證碼頁已經上傳過對話截圖的，就不再請他分享 */}
        {t.status === "held" && evidence?.kind !== "uploaded" && (
          <Link href={`/share?transfer=${t.id}`} className="block card p-5 ring-2 ring-blue-200">
            <div className="flex items-start gap-3">
              <AgentAvatar />
              <div>
                <div className="text-[15px] font-semibold text-neutral-900">有人叫您轉這筆錢嗎？</div>
                <p className="text-sm text-neutral-600 mt-1 leading-relaxed">把對話分享給防詐助理{AGENT_NAME}，10 秒內幫您檢查是不是詐騙，也能加快審核。</p>
                <div className="text-sm font-semibold text-blue-600 mt-2">分享對話 ›</div>
              </div>
            </div>
          </Link>
        )}
        <Receipt t={t} />
        <div className="grid grid-cols-2 gap-2">
          <button onClick={reset} className="btn-soft rounded-xl py-3 text-[15px]">
            再轉一筆
          </button>
          <Link href="/" className="btn-primary rounded-xl py-3 text-[15px] text-center">
            回首頁
          </Link>
        </div>
      </div>
    );
  }

  // ─────────── 確認 + OTP ───────────
  if (step.kind === "confirm") {
    const t = step.transfer;
    const high = step.notice?.level === "high";
    const warn = step.notice && step.notice.level !== "low";
    const questions = step.notice?.questions ?? [];
    const unanswered = questions.filter((q) => !care[q.id]).length;
    const trust = step.notice?.trustCheck;
    // 回答「和收款人不熟」→ 要上傳對話截圖或略過
    const evidenceQ = questions.find((q) => q.options.find((o) => o.id === care[q.id])?.needsEvidence);
    const waitingEvidence = Boolean(evidenceQ) && !evidence;
    return (
      <div key="confirm" className="page-enter px-4 pt-6 pb-6 space-y-4">
        <Steps current={2} />
        {/* 模擬手機簡訊通知 */}
        <div className="ink-button rounded-2xl p-4 text-sm leading-relaxed">
          <div className="flex justify-between text-white/60 text-xs font-semibold mb-1.5">
            <span>訊息・模擬簡訊</span>
            <span>現在</span>
          </div>
          {step.sms}
        </div>

        {warn && step.notice && (
          <section className={cn("rounded-3xl border p-5", high ? "bg-red-50/90 border-red-200 text-red-950" : "bg-amber-50/90 border-amber-200 text-amber-950")}>
            {/* 不放左側圖示欄，文字用滿整張卡片寬度，避免一直換行 */}
            <div className="flex items-center gap-2.5">
              <IconTile icon={high ? ShieldAlert : AlertTriangle} tone={high ? "red" : "amber"} size="sm" />
              <div>
                <div className="text-[13px] font-semibold opacity-75">{AGENT_NAME}提醒您</div>
                <p className="text-base font-semibold">{high ? "這筆轉帳需要專員確認" : "轉帳前請再確認一下"}</p>
              </div>
            </div>
            {high && (
              <p className="text-sm font-semibold mt-3">
                送出後這筆轉帳會先暫停，
                <br />
                由專員與您確認，款項不會立即扣除。
              </p>
            )}
            <p className="text-sm mt-3">和您平常的轉帳習慣不同：</p>
            <ul className="text-sm mt-1 list-disc pl-5 space-y-0.5">
              {step.notice.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="text-sm mt-3 leading-relaxed">
              有人透過電話、LINE 叫您轉帳嗎？
              <br />
              請先停止，撥打 <b>165</b> 反詐騙專線確認。
            </p>
          </section>
        )}

        {questions.length > 0 && (
          <section className="card p-5">
            <div className="flex items-center gap-3">
              <AgentAvatar />
              <div>
                <p className="text-base font-semibold text-neutral-900">{AGENT_NAME}想跟您確認幾件事</p>
                <p className="text-[13px] text-neutral-500">
                  {trust ? (
                    <>
                      第一次轉給這位收款人，
                      <br />
                      金額達單筆額度的 {trust.percent}% 以上
                    </>
                  ) : (
                    "據實回答能幫您避開詐騙，不影響您的權益"
                  )}
                </p>
              </div>
            </div>
            <ol className="mt-4 space-y-4">
              {questions.map((q, i) => (
                <li key={q.id}>
                  <p className="text-[15px] font-medium text-neutral-900">
                    {i + 1}. {q.text}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {q.options.map((o) => {
                      const on = care[q.id] === o.id;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setCare((c) => ({ ...c, [q.id]: o.id }))}
                          className={cn(
                            "rounded-xl border px-3 py-2 text-sm text-left transition",
                            on ? "border-blue-500 bg-blue-50 text-blue-700 font-semibold ring-2 ring-blue-500/15" : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300",
                          )}
                        >
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                  {evidenceQ?.id === q.id && <EvidenceUpload transferId={t.id} value={evidence} onChange={setEvidence} />}
                </li>
              ))}
            </ol>
          </section>
        )}

        <Receipt t={t} />

        <section className="card p-5">
          <label className={LABEL}>簡訊驗證碼</label>
          <input
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            placeholder="6 位數驗證碼"
            className="field mt-2 text-center text-xl! tracking-[0.5em] font-mono placeholder:tracking-normal placeholder:text-base placeholder:font-sans"
          />
          {error && <p className="text-sm font-medium text-red-600 mt-2">{error}</p>}
        </section>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              startTransition(async () => {
                await cancelTransferAction(t.id);
                reset();
              });
            }}
            className="btn-soft rounded-xl py-3 text-[15px]"
          >
            取消
          </button>
          <button
            onClick={() => confirm(t, Boolean(evidenceQ))}
            disabled={pending || otp.length !== 6 || unanswered > 0 || waitingEvidence}
            className="btn-primary rounded-xl py-3 text-[15px] disabled:opacity-50"
          >
            {pending ? "處理中…" : "確認轉帳"}
          </button>
        </div>
        {unanswered > 0 ? (
          <p className="text-center text-[13px] text-neutral-500 -mt-1">請先回答{AGENT_NAME}的 {unanswered} 個問題</p>
        ) : (
          waitingEvidence && <p className="text-center text-[13px] text-neutral-500 -mt-1">請上傳對話截圖，或選擇略過</p>
        )}
      </div>
    );
  }

  // ─────────── 填寫表單 ───────────
  return (
    <div key="form" className="page-enter px-4 pt-6 pb-6 space-y-4">
      <PageTitle title="轉帳" subtitle={`每一筆轉帳，防詐助理${AGENT_NAME}都會先幫您看一眼。`} />
      <Steps current={1} />

      <section className="card p-5">
        <label className={LABEL}>轉出帳戶</label>
        <select value={fromAccount} onChange={(e) => setFromAccount(e.target.value)} className="field mt-2">
          {accounts.map((a) => (
            <option key={a.accountNo} value={a.accountNo}>
              {a.type} {a.accountNo}
            </option>
          ))}
        </select>
        {from && (
          <p className="text-sm text-neutral-600 mt-2">
            可用餘額 <b className="tabular-nums text-neutral-900">{ntd(from.balance)}</b>
          </p>
        )}
      </section>

      <section className="card p-5">
        <label className={LABEL}>轉入對象</label>
        <div className="mt-3 space-y-2">
          {payees.map((p) => {
            const on = payeeId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPayeeId(p.id)}
                className={cn(
                  "w-full text-left rounded-2xl border px-4 py-3 flex items-center gap-3 transition",
                  on ? "border-blue-400 bg-blue-50/70 ring-4 ring-blue-500/10" : "border-neutral-200 bg-white hover:border-neutral-300",
                )}
              >
                <span
                  className={cn(
                    "grid place-items-center w-10 h-10 rounded-full text-[15px] font-bold shrink-0",
                    on ? "bg-linear-to-br from-blue-500 to-blue-300 text-white" : "bg-neutral-100 text-neutral-600",
                  )}
                >
                  {(p.nickname ?? p.name).slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  {/* 第一行：暱稱＋標籤（不換行）；第二行：戶名・銀行；第三行：帳號 */}
                  <span className="flex items-center gap-2">
                    <span className="text-[15px] font-semibold text-neutral-900 whitespace-nowrap">{p.nickname ?? p.name}</span>
                    {p.designated && <Tag tone="blue">約定</Tag>}
                  </span>
                  <span className="block text-[13px] text-neutral-600 mt-0.5 truncate">
                    {p.nickname ? `${p.name}・` : ""}
                    {bankName(p.bankCode)}
                  </span>
                  <span className="block text-[13px] text-neutral-500 font-mono">
                    {p.bankCode}-{p.accountNo}
                  </span>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setPayeeId("new")}
            className={cn(
              "w-full rounded-2xl border px-4 py-3 flex items-center gap-3 text-[15px] font-semibold transition",
              payeeId === "new" ? "border-blue-400 bg-blue-50/70 text-blue-700 ring-4 ring-blue-500/10" : "border-dashed border-neutral-300 text-neutral-600",
            )}
          >
            <span className="grid place-items-center w-10 h-10 rounded-full bg-neutral-100 text-neutral-600">
              <Plus size={18} />
            </span>
            輸入其他帳號（非約定）
          </button>
        </div>

        {payeeId === "new" && (
          <div className="mt-3 space-y-2">
            <select value={manual.toBank} onChange={(e) => setManual({ ...manual, toBank: e.target.value })} className="field">
              {banks.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} {b.name}
                </option>
              ))}
            </select>
            <input
              value={manual.toAccount}
              onChange={(e) => setManual({ ...manual, toAccount: e.target.value })}
              inputMode="numeric"
              placeholder="轉入帳號"
              className="field font-mono"
            />
            <input
              value={manual.toName}
              onChange={(e) => setManual({ ...manual, toName: e.target.value })}
              placeholder={manual.toBank === OWN_BANK.code ? "戶名（同行帳戶會自動帶出）" : "戶名（選填）"}
              className="field"
            />
          </div>
        )}
      </section>

      <section className="card p-5 space-y-4">
        <div>
          <label className={LABEL}>轉帳金額</label>
          <div className="mt-2 flex items-baseline gap-2 rounded-2xl bg-white border border-neutral-200 px-4 py-3 focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-500/10">
            <span className="text-lg font-semibold text-neutral-500">NT$</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="0"
              className="flex-1 min-w-0 bg-transparent text-[30px] leading-none font-semibold tracking-tight tabular-nums outline-none text-neutral-900 placeholder:text-neutral-300"
            />
          </div>
          <p className="text-[13px] text-neutral-500 mt-2">
            {designated ? "約定帳戶" : "非約定帳戶"}單筆上限 {ntd(limit)}
            {!designated && (
              <>
                <br />
                每日 {ntd(limits.nonDesignated.daily)}・每月 {ntd(limits.nonDesignated.monthly)}
              </>
            )}
          </p>
        </div>
        <div>
          <label className={LABEL}>附言（選填，20 字內）</label>
          <input value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={20} className="field mt-2" />
        </div>
      </section>

      {error && <p className="text-[15px] font-medium text-red-700 bg-red-50 border border-red-100 rounded-2xl p-4">{error}</p>}
      <button
        onClick={submit}
        disabled={pending || !amount || (payeeId === "new" && !manual.toAccount)}
        className="w-full btn-primary rounded-xl py-3.5 text-base disabled:opacity-50"
      >
        {pending ? "檢查中…" : "下一步"}
      </button>
    </div>
  );
}

function Receipt({ t }: { t: TransferView }) {
  const rows: [string, React.ReactNode][] = [
    ["轉出帳戶", <span key="f" className="font-mono">{t.fromAccount}</span>],
    ["轉入銀行", `${t.toBank} ${bankName(t.toBank)}`],
    ["轉入帳號", <span key="a" className="font-mono">{t.toAccount}</span>],
    ["戶名", t.toName],
    ["金額", <b key="m" className="tabular-nums text-neutral-900">{ntd(t.amount)}</b>],
    ["附言", t.memo || "—"],
    ["帳號類型", t.designated ? "約定轉入帳號" : "非約定轉入帳號"],
    ["交易序號", <span key="i" className="font-mono text-[13px]">{t.id}</span>],
  ];
  return (
    <dl className="card px-5 py-2 divide-y divide-neutral-100">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between py-3 gap-4 text-[15px]">
          <dt className="text-neutral-500 shrink-0">{k}</dt>
          <dd className="text-right wrap-anywhere text-neutral-800 font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
