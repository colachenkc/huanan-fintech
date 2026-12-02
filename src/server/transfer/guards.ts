import { OWN_BANK, ntd } from "../../lib/banks";
import { db } from "../db";
import { needsEvidence, pickQuestions, scoreCare, scoreEvidence } from "../fraud/care";
import { getTrustCheck } from "../settings";
import { scoreTransfer, withExtraFactors } from "../fraud/txn-risk";
import { getAccount } from "../queries";
import type { GuardResult, TransferGuard } from "./types";

// 台灣網銀常見的限額規範（簡化版）
export const LIMITS = {
  nonDesignated: { single: 50_000, daily: 100_000, monthly: 200_000 },
  designated: { single: 2_000_000, daily: 3_000_000 },
};

export type Limits = typeof LIMITS;

/**
 * 個別客戶調高的非約定限額（模擬客戶已申請提高網銀額度）。
 * mei（68 歲）調高後，大額的詐騙轉帳不會先被限額擋掉，能展示金流評分與 AI 判讀如何攔下。
 */
const LIMIT_OVERRIDES: Record<string, Partial<Limits>> = {
  mei: { nonDesignated: { single: 500_000, daily: 1_000_000, monthly: 2_000_000 } },
};

export function limitsFor(user: { username: string }): Limits {
  return { ...LIMITS, ...LIMIT_OVERRIDES[user.username] };
}

const allow = (guard: string): GuardResult => ({ guard, decision: "allow" });

export const validationGuard: TransferGuard = {
  name: "validation",
  check({ draft, from }) {
    if (!Number.isInteger(draft.amount) || draft.amount <= 0) return { guard: "validation", decision: "block", reason: "轉帳金額需為正整數" };
    if (!/^\d{10,16}$/.test(draft.toAccount)) return { guard: "validation", decision: "block", reason: "轉入帳號格式不正確（10–16 碼數字）" };
    if (draft.toBank === OWN_BANK.code && draft.toAccount === from.account_no)
      return { guard: "validation", decision: "block", reason: "不能轉帳給自己的同一個帳戶" };
    if (draft.memo.length > 20) return { guard: "validation", decision: "block", reason: "附言最多 20 字" };
    return allow("validation");
  },
};

export const recipientGuard: TransferGuard = {
  name: "recipient",
  check({ draft }) {
    if (draft.toBank !== OWN_BANK.code) return allow("recipient"); // 跨行帳戶無法驗證，模擬為一律存在
    return getAccount(draft.toAccount)
      ? allow("recipient")
      : { guard: "recipient", decision: "block", reason: "查無此轉入帳號" };
  },
};

export const balanceGuard: TransferGuard = {
  name: "balance",
  check({ draft, from }) {
    return from.balance >= draft.amount
      ? allow("balance")
      : { guard: "balance", decision: "block", reason: `可用餘額不足（目前 ${ntd(from.balance)}）` };
  },
};

export const limitGuard: TransferGuard = {
  name: "limit",
  check({ user, draft, designated, usage }) {
    const LIMITS = limitsFor(user);
    const b = (reason: string, detail: Record<string, unknown>): GuardResult => ({ guard: "limit", decision: "block", reason, detail });
    if (designated) {
      const L = LIMITS.designated;
      if (draft.amount > L.single) return b(`約定轉帳單筆上限 ${ntd(L.single)}`, { limit: L.single });
      if (usage.today + draft.amount > L.daily) return b(`超過約定轉帳每日上限 ${ntd(L.daily)}`, { used: usage.today });
      return allow("limit");
    }
    const L = LIMITS.nonDesignated;
    if (draft.amount > L.single) return b(`非約定帳戶單筆上限 ${ntd(L.single)}，如需更高額度請臨櫃辦理約定轉入帳號`, { limit: L.single });
    if (usage.nonDesignatedToday + draft.amount > L.daily)
      return b(`超過非約定轉帳每日上限 ${ntd(L.daily)}（今日已轉 ${ntd(usage.nonDesignatedToday)}）`, { used: usage.nonDesignatedToday });
    if (usage.nonDesignatedMonth + draft.amount > L.monthly)
      return b(`超過非約定轉帳每月上限 ${ntd(L.monthly)}（本月已轉 ${ntd(usage.nonDesignatedMonth)}）`, { used: usage.nonDesignatedMonth });
    return allow("limit");
  },
};

export const watchlistGuard: TransferGuard = {
  name: "watchlist",
  check({ draft }) {
    const hit = db()
      .prepare("SELECT reason FROM watchlist WHERE bank_code = ? AND account_no = ?")
      .get(draft.toBank, draft.toAccount) as { reason: string } | undefined;
    if (!hit) return allow("watchlist");
    return {
      guard: "watchlist",
      decision: "block",
      reason: "轉入帳戶為警示帳戶，無法轉帳。若您是依照他人指示轉帳，請立即撥打 165 反詐騙專線。",
      detail: { watchlistReason: hit.reason },
    };
  },
};

/**
 * 金流風險評分（src/server/fraud/txn-risk.ts）＋小燈關懷提問（src/server/fraud/care.ts）：
 * - preview：計算分數；中、高風險時挑出要問客戶的題目（careQuestions），OTP 頁顯示提醒與提問
 * - confirm：重新計算，並把客戶的回答加進分數（例如「有人在電話上教您操作」+35）
 * - 高風險 → 暫停交人工審核；中風險 → 放行但列入後台觀察名單；低風險 → 放行
 */
export const riskGuard: TransferGuard = {
  name: "risk",
  check({ stage, user, from, draft, payee, designated, now, transferId, care }) {
    const base = scoreTransfer({
      userId: user.id,
      age: user.age,
      balance: from.balance,
      toBank: draft.toBank,
      toAccount: draft.toAccount,
      amount: draft.amount,
      memo: draft.memo,
      designated,
      payeeCreatedAt: payee?.created_at ?? null,
      asOf: now,
      excludeTransferId: transferId,
    });
    const careResult = care ? scoreCare(care.answers, care.asked) : null;
    if (careResult && care && needsEvidence(care.answers, care.asked)) {
      const ev = evidenceFactor(transferId, care.evidence, base.factors);
      if (ev.factor) careResult.factors.push(ev.factor);
      careResult.answers.push({ question: "和收款人的對話紀錄", answer: ev.answer, points: ev.factor?.points ?? 0 });
    }
    let risk = careResult ? withExtraFactors(base, careResult.factors, draft.amount) : base;
    // 回答只能讓風險升高、不能降級：詐騙集團常會教被害人怎麼回答（例如「說你見過面」）
    const RANK = { low: 0, medium: 1, high: 2 };
    if (RANK[risk.level] < RANK[base.level]) risk = { ...risk, level: base.level };
    // 新收款人信任確認：首次轉帳給這個帳戶，且金額達非約定單筆額度的一定比例（後台「轉帳防護設定」）
    const trustSetting = getTrustCheck();
    const trustThreshold = Math.ceil((limitsFor(user).nonDesignated.single * trustSetting.percent) / 100);
    const trustCheck = trustSetting.enabled && base.factors.some((f) => f.key === "newPayee") && draft.amount >= trustThreshold;
    const careQuestions =
      stage === "preview" && (risk.level !== "low" || trustCheck)
        ? pickQuestions(risk.level, risk.factors.map((f) => f.key), { trust: trustCheck }).map((q) => q.id)
        : undefined;
    const detail = {
      stage,
      score: risk.score,
      level: risk.level,
      factors: risk.factors,
      baseline: risk.baseline,
      ...(careQuestions && { careQuestions }),
      ...(trustCheck && { trustCheck: { percent: trustSetting.percent, threshold: trustThreshold } }),
      ...(careResult && { care: careResult.answers, scoreBeforeCare: base.score }),
    };
    if (stage === "confirm" && risk.level === "high") {
      // 原本不是高風險、因為客戶的回答才升級 → 說明是依回答暫停
      const byCare = base.level !== "high";
      return {
        guard: "risk",
        decision: "hold",
        reason: byCare
          ? "依您剛才的回答，這筆轉帳和常見的詐騙情況相似。為保障您的資金安全，已暫停並交由專人確認，我們會盡快與您聯繫。"
          : "這筆轉帳與您平常的使用習慣不同，為保障您的資金安全，已暫停並交由專人確認，我們會盡快與您聯繫。",
        detail,
      };
    }
    return { guard: "risk", decision: "allow", detail };
  },
};

/**
 * 信任確認佐證的加分。上傳的對話如果已經提到這個收款帳號，金流評分的「對話判讀連動」已經加過分，這裡就不重複加。
 */
function evidenceFactor(transferId: string | undefined, evidence: "uploaded" | "skipped" | undefined, baseFactors: { key: string }[]) {
  const skipped = { factor: scoreEvidence("skipped"), answer: "略過，未提供" };
  if (evidence !== "uploaded" || !transferId) return skipped;
  const row = db()
    .prepare("SELECT result FROM chat_analyses WHERE transfer_id = ? ORDER BY created_at DESC LIMIT 1")
    .get(transferId) as { result: string } | undefined;
  if (!row) return skipped;
  const r = JSON.parse(row.result) as { riskLevel: "high" | "medium" | "low"; scamType: string };
  const LV = { high: "高", medium: "中", low: "低" };
  const answer = `已上傳，小燈判讀為${LV[r.riskLevel]}風險${r.riskLevel !== "low" && r.scamType ? `（${r.scamType}）` : ""}`;
  if (baseFactors.some((f) => f.key === "chat")) return { factor: null, answer: `${answer}；已計入對話判讀連動` };
  return { factor: scoreEvidence(r.riskLevel, r.riskLevel === "low" ? undefined : r.scamType), answer };
}

/**
 * Guard 註冊表：依序執行。
 * 🔌 之後的防詐攔截就是在這裡加一個新的 guard。
 */
export const GUARDS: TransferGuard[] = [validationGuard, recipientGuard, watchlistGuard, balanceGuard, limitGuard, riskGuard];
