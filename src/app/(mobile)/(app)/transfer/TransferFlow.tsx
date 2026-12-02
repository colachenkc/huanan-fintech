"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { OWN_BANK, bankName, ntd } from "@/lib/banks";
import { cancelTransferAction, confirmTransferAction, startTransferAction, type RiskNotice, type TransferView } from "./actions";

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
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  const payee = payees.find((p) => p.id === payeeId);
  const from = accounts.find((a) => a.accountNo === fromAccount);
  const designated = Boolean(payee?.designated);
  const limit = designated ? limits.designated.single : limits.nonDesignated.single;

  function submit() {
    setError("");
    const target = payee
      ? { toBank: payee.bankCode, toAccount: payee.accountNo, toName: payee.name }
      : manual;
    startTransition(async () => {
      const r = await startTransferAction({ fromAccount, ...target, amount: Number(amount), memo });
      if (!r.ok) return setError(r.error);
      if (r.transfer.status !== "pending_otp") return setStep({ kind: "result", transfer: r.transfer });
      setOtp("");
      setStep({ kind: "confirm", transfer: r.transfer, sms: r.simulatedSms ?? "", notice: r.notice });
    });
  }

  function confirm(t: TransferView) {
    setError("");
    startTransition(async () => {
      const r = await confirmTransferAction(t.id, otp);
      if (!r.ok) return setError(r.error);
      setStep({ kind: "result", transfer: r.transfer });
    });
  }

  function reset() {
    setStep({ kind: "form" });
    setAmount("");
    setMemo("");
    setError("");
  }

  // ─────────── 結果 ───────────
  if (step.kind === "result") {
    const t = step.transfer;
    const meta = {
      completed: { icon: "✅", title: "轉帳成功", color: "text-emerald-600" },
      held: { icon: "⏸️", title: "交易審核中", color: "text-amber-600" },
      rejected: { icon: "⛔", title: "交易未完成", color: "text-red-600" },
      cancelled: { icon: "↩️", title: "交易已取消", color: "text-slate-500" },
    }[t.status as "completed" | "held" | "rejected" | "cancelled"] ?? { icon: "ℹ️", title: t.status, color: "" };
    return (
      <div className="p-4 space-y-4">
        <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
          <div className="text-4xl">{meta.icon}</div>
          <h2 className={`text-lg font-semibold mt-2 ${meta.color}`}>{meta.title}</h2>
          <div className="text-3xl font-semibold tabular-nums mt-3">{ntd(t.amount)}</div>
          {t.statusReason && <p className="text-sm text-slate-600 mt-3 bg-slate-50 rounded-lg p-3">{t.statusReason}</p>}
        </div>
        {t.status === "held" && (
          <Link href={`/share?transfer=${t.id}`} className="block bg-white border-2 border-brand/30 rounded-2xl p-4 shadow-sm">
            <div className="font-medium text-brand">🛡️ 有人叫您轉這筆錢嗎？</div>
            <p className="text-sm text-slate-600 mt-1">把對話分享給我們，AI 會立刻幫您檢查是不是詐騙，也能加快審核。</p>
            <div className="text-sm text-brand mt-2">分享對話 ›</div>
          </Link>
        )}
        <Receipt t={t} />
        <div className="grid grid-cols-2 gap-2">
          <button onClick={reset} className="bg-white border border-slate-200 rounded-xl py-3 text-sm">再轉一筆</button>
          <Link href="/" className="bg-brand text-white rounded-xl py-3 text-sm text-center">回首頁</Link>
        </div>
      </div>
    );
  }

  // ─────────── 確認 + OTP ───────────
  if (step.kind === "confirm") {
    const t = step.transfer;
    return (
      <div className="p-4 space-y-4">
        {/* 模擬手機簡訊通知 */}
        <div className="bg-slate-800/95 text-white rounded-2xl p-3 shadow-lg text-xs">
          <div className="flex justify-between text-white/60 mb-1">
            <span>💬 訊息（模擬簡訊）</span>
            <span>現在</span>
          </div>
          {step.sms}
        </div>

        <h2 className="font-semibold">確認轉帳資料</h2>
        <Receipt t={t} />

        {step.notice && (
          <div className={`rounded-2xl p-4 text-sm border ${step.notice.level === "high" ? "bg-red-50 border-red-200 text-red-900" : "bg-amber-50 border-amber-200 text-amber-900"}`}>
            <p className="font-semibold">{step.notice.level === "high" ? "⏸️ 這筆轉帳需要專員確認" : "⚠️ 轉帳前請再確認一下"}</p>
            {step.notice.level === "high" && (
              <p className="mt-1 font-medium">送出後，這筆轉帳將暫停並由專員與您確認，款項不會立即扣除。</p>
            )}
            <p className="mt-1">這筆轉帳和您平常的習慣不太一樣：</p>
            <ul className="mt-1 list-disc pl-5 space-y-0.5">
              {step.notice.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
            <p className="mt-2">
              如果是有人透過電話、LINE 或網路要求您轉帳（例如投資老師、檢警、客服、網友），請先停止，撥打 <b>165</b> 反詐騙專線確認。
            </p>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm p-4">
          <label className="text-sm text-slate-600">簡訊驗證碼（OTP）</label>
          <input
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            placeholder="請輸入 6 位數驗證碼"
            className="mt-2 w-full border border-slate-200 rounded-xl px-4 py-3 text-center text-lg tracking-[0.5em] font-mono"
          />
          {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              startTransition(async () => {
                await cancelTransferAction(t.id);
                reset();
              });
            }}
            className="bg-white border border-slate-200 rounded-xl py-3 text-sm"
          >
            取消
          </button>
          <button
            onClick={() => confirm(t)}
            disabled={pending || otp.length !== 6}
            className="bg-brand text-white rounded-xl py-3 text-sm disabled:opacity-50"
          >
            {pending ? "處理中…" : "確認轉帳"}
          </button>
        </div>
      </div>
    );
  }

  // ─────────── 填寫表單 ───────────
  return (
    <div className="p-4 space-y-4">
      <section className="bg-white rounded-2xl shadow-sm p-4">
        <label className="text-xs text-slate-500">轉出帳戶</label>
        <select value={fromAccount} onChange={(e) => setFromAccount(e.target.value)} className="mt-1 w-full bg-slate-50 rounded-lg px-3 py-2 text-sm">
          {accounts.map((a) => (
            <option key={a.accountNo} value={a.accountNo}>
              {a.type} {a.accountNo}
            </option>
          ))}
        </select>
        {from && <p className="text-xs text-slate-500 mt-2">可用餘額 <b className="tabular-nums text-slate-800">{ntd(from.balance)}</b></p>}
      </section>

      <section className="bg-white rounded-2xl shadow-sm p-4">
        <label className="text-xs text-slate-500">轉入對象</label>
        <div className="mt-2 space-y-2">
          {payees.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPayeeId(p.id)}
              className={`w-full text-left rounded-xl border px-3 py-2.5 ${payeeId === p.id ? "border-brand bg-brand-light/40" : "border-slate-200"}`}
            >
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">{p.nickname ?? p.name}</span>
                {p.nickname && <span className="text-slate-500">{p.name}</span>}
                {p.designated && <span className="ml-auto text-[10px] bg-brand text-white rounded px-1.5 py-0.5">約定</span>}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {bankName(p.bankCode)} {p.bankCode}-{p.accountNo}
              </div>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPayeeId("new")}
            className={`w-full text-left rounded-xl border px-3 py-2.5 text-sm ${payeeId === "new" ? "border-brand bg-brand-light/40" : "border-slate-200 border-dashed"}`}
          >
            ＋ 輸入其他帳號（非約定）
          </button>
        </div>

        {payeeId === "new" && (
          <div className="mt-3 space-y-2">
            <select
              value={manual.toBank}
              onChange={(e) => setManual({ ...manual, toBank: e.target.value })}
              className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm"
            >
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
              className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm font-mono"
            />
            <input
              value={manual.toName}
              onChange={(e) => setManual({ ...manual, toName: e.target.value })}
              placeholder={manual.toBank === OWN_BANK.code ? "戶名（同行帳戶會自動帶出）" : "戶名（選填）"}
              className="w-full bg-slate-50 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
        <div>
          <label className="text-xs text-slate-500">轉帳金額</label>
          <div className="flex items-center mt-1 bg-slate-50 rounded-lg px-3">
            <span className="text-slate-400 text-sm">NT$</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="0"
              className="flex-1 bg-transparent px-2 py-2.5 text-xl tabular-nums outline-none"
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {designated ? "約定帳戶" : "非約定帳戶"}單筆上限 {ntd(limit)}
            {!designated && `，每日 ${ntd(limits.nonDesignated.daily)}，每月 ${ntd(limits.nonDesignated.monthly)}`}
          </p>
        </div>
        <div>
          <label className="text-xs text-slate-500">附言（選填，20 字內）</label>
          <input value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={20} className="mt-1 w-full bg-slate-50 rounded-lg px-3 py-2 text-sm" />
        </div>
      </section>

      {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl p-3">{error}</p>}
      <button
        onClick={submit}
        disabled={pending || !amount || (payeeId === "new" && !manual.toAccount)}
        className="w-full bg-brand text-white rounded-xl py-3.5 font-medium disabled:opacity-50"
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
    ["金額", <b key="m" className="tabular-nums">{ntd(t.amount)}</b>],
    ["附言", t.memo || "—"],
    ["帳號類型", t.designated ? "約定轉入帳號" : "非約定轉入帳號"],
    ["交易序號", <span key="i" className="font-mono text-xs">{t.id}</span>],
  ];
  return (
    <dl className="bg-white rounded-2xl shadow-sm p-4 text-sm divide-y divide-slate-100">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between py-2 gap-4">
          <dt className="text-slate-500 shrink-0">{k}</dt>
          <dd className="text-right break-all">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
