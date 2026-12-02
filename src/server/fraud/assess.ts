// 小燈綜合判斷：把「金流評分、關懷提問的回答、客戶分享的對話、警示名單、客戶背景」整理成一份給專員的建議
// - 只是建議，放行或拒絕仍由專員決定
// - 結果依輸入內容的雜湊存檔：資料沒變就不重算（後台每 5 秒自動更新也不會一直呼叫模型）；客戶後來又分享對話，就會重新判斷
// - 模型無法使用時改用規則產生建議
import { createHash } from "node:crypto";
import { generateText, Output } from "ai";
import { z } from "zod";
import { ntd } from "../../lib/banks";
import type { getCase } from "../admin";
import { chatModel, llmAvailable } from "../ai/model";
import { db } from "../db";

export type Recommendation = "confirm_fraud" | "reject" | "call_customer" | "release";

export const RECOMMENDATION_LABEL: Record<Recommendation, string> = {
  confirm_fraud: "建議確認詐騙",
  reject: "建議拒絕",
  call_customer: "建議先致電客戶",
  release: "建議放行",
};

export interface Assessment {
  recommendation: Recommendation;
  confidence: "high" | "medium" | "low";
  headline: string;
  evidence: { source: "金流" | "對話" | "關懷提問" | "警示名單" | "客戶背景"; text: string; pointsTo: "詐騙" | "正常" }[];
  conflicts: string[];
  callScript: string[];
  engine: "llm" | "rules";
  /** 模型的建議被安全規則調整時的說明 */
  adjusted?: string;
  model?: string;
  createdAt: string;
  latencyMs: number;
}

const SCHEMA = z.object({
  recommendation: z.enum(["confirm_fraud", "reject", "call_customer", "release"]),
  confidence: z.enum(["high", "medium", "low"]),
  headline: z.string().describe("一句話結論，30 字內，例如「投資詐騙特徵明確，對方指定的帳號就是本筆收款帳號」"),
  evidence: z
    .array(
      z.object({
        source: z.enum(["金流", "對話", "關懷提問", "警示名單", "客戶背景"]),
        text: z.string().describe("具體事實，30 字內，只能引用提供的資料"),
        pointsTo: z.enum(["詐騙", "正常"]).describe("這項證據支持哪一邊：詐騙 = 讓人更懷疑是詐騙；正常 = 讓人相信是正常交易"),
      }),
    )
    .describe("3–6 項最關鍵的證據，最重要的放前面"),
  conflicts: z.array(z.string()).describe("資料之間互相矛盾或需要確認的地方，例如對話中的金額和轉帳不同；沒有就是空陣列"),
  callScript: z.array(z.string()).describe("專員致電客戶時建議問的 2–3 個問題，口語、不要用專業術語"),
});

const SYSTEM = `你是銀行交易風控的資深審核員，要協助專員判斷一筆被暫停的轉帳該怎麼處理。
可選的建議：
- confirm_fraud：詐騙證據明確（例如對話被判定高風險且要求轉入的就是本筆收款帳號、收款帳戶在警示名單、客戶回答對方要求繳保證金或保密）。專員確認後收款帳戶會列入警示名單
- reject：很可能是詐騙但證據還不完整，先不扣款
- call_customer：訊號互相矛盾或資訊不足，需要先打電話問客戶
- release：有明確的正常理由（例如客戶回答給家人、收款人見過面、對話判定為正常），金流訊號只是金額較大
規則：
1. 只能根據提供的資料，不可以推測沒有出現的事實。
2. 寧可保守：只要有「有人指導操作、要求保密、保證獲利、繳保證金/解凍」其中一項，就不要建議 release。
3. 高齡客戶被詐騙時常會替對方說話，客戶回答「正常」不能單獨推翻對話中的詐騙證據。
4. evidence 的 source 要對應資料的段落：【關懷提問】的回答填「關懷提問」；只有【客戶分享的對話】的內容才能填「對話」；【金流評分】填「金流」；【警示名單】填「警示名單」；年齡與平常習慣填「客戶背景」。
5. 用繁體中文，具體、精簡，給忙碌的專員看。`;

type CaseData = NonNullable<ReturnType<typeof getCase>>;

interface RiskDetail {
  score: number;
  level: string;
  factors: { key: string; label: string; points: number }[];
  care?: { question: string; answer: string; points: number }[];
  scoreBeforeCare?: number;
}

/** 整理成給模型看的事實清單（也用來算雜湊） */
function facts(d: CaseData) {
  const { c, customer, account, payeeHistory, designatedPayee, watch, otherSenders, guards, chats } = d;
  const risk = guards.findLast((g) => g.guard === "risk")?.detail as RiskDetail | undefined;
  const lines: string[] = [];
  lines.push(`【交易】${ntd(c.amount)} 轉到 ${c.to_bank}-${c.to_account}（戶名：${c.to_name}），附言：${c.memo || "無"}，${c.designated ? "約定帳號" : "非約定帳號"}`);
  lines.push(`轉出後餘額 ${ntd(account.balance - c.amount)}（佔餘額 ${Math.round((c.amount / Math.max(1, account.balance)) * 100)}%）`);
  lines.push(`【客戶背景】${customer.age} 歲。${customer.persona}`);
  lines.push(payeeHistory.n ? `過去曾轉給此帳戶 ${payeeHistory.n} 次` : "首次轉帳給此帳戶");
  if (designatedPayee) lines.push(`收款人在客戶的${designatedPayee.designated ? "約定" : "常用"}帳號名單中（${designatedPayee.nickname ?? designatedPayee.name}）`);
  if (watch) lines.push(`【警示名單】收款帳戶已列為警示帳戶：${watch.reason}`);
  if (otherSenders) lines.push(`另有 ${otherSenders} 位本行客戶近期也轉帳到此帳戶`);
  if (risk) {
    lines.push(`【金流評分】${risk.score} 分（${risk.level}）${risk.scoreBeforeCare !== undefined ? `，回答關懷提問前為 ${risk.scoreBeforeCare} 分` : ""}`);
    for (const f of risk.factors.filter((f) => !f.key.startsWith("care_"))) lines.push(`- ${f.points > 0 ? "+" : ""}${f.points} ${f.label}`);
  }
  if (risk?.care?.length) {
    lines.push("【關懷提問】客戶在轉帳時的回答：");
    for (const a of risk.care) lines.push(`- ${a.question} → ${a.answer}`);
  } else lines.push("【關懷提問】無（這筆轉帳沒有出題）");
  if (chats.length) {
    for (const ch of chats.slice(0, 3)) {
      const r = ch.result;
      lines.push(`【客戶分享的對話】判定 ${r.riskLevel}（${r.riskScore} 分），手法：${r.scamType}`);
      lines.push(`- 對話中的帳號與本筆收款帳號：${{ match: "相同", mismatch: "不同", none: "對話中沒有帳號", "n/a": "未比對" }[r.accountCheck]}`);
      lines.push(`- 摘要：${r.summary}`);
      for (const f of r.redFlags.filter((f) => f.verified).slice(0, 4)) lines.push(`- 可疑語句「${f.quote}」：${f.reason}`);
      for (const n of r.verifyNotes) lines.push(`- 需確認：${n}`);
    }
  } else lines.push("【客戶分享的對話】客戶尚未分享");
  return lines.join("\n");
}

/** 模型無法使用時的規則式建議 */
function rules(d: CaseData): Omit<Assessment, "createdAt" | "latencyMs"> {
  const risk = d.guards.findLast((g) => g.guard === "risk")?.detail as RiskDetail | undefined;
  const chat = d.chats[0]?.result;
  const careHits = (risk?.care ?? []).filter((a) => a.points > 0);
  const evidence: Assessment["evidence"] = [];
  if (d.watch) evidence.push({ source: "警示名單", text: `收款帳戶為警示帳戶：${d.watch.reason}`, pointsTo: "詐騙" });
  if (chat && chat.riskLevel !== "low") evidence.push({ source: "對話", text: `對話判定${chat.riskLevel === "high" ? "高" : "中"}風險（${chat.scamType}）`, pointsTo: "詐騙" });
  if (chat?.accountCheck === "match") evidence.push({ source: "對話", text: "對話中要求轉入的帳號就是本筆收款帳號", pointsTo: "詐騙" });
  for (const a of careHits) evidence.push({ source: "關懷提問", text: `${a.question}：${a.answer}`, pointsTo: "詐騙" });
  if (risk) evidence.push({ source: "金流", text: `金流風險 ${risk.score} 分：${risk.factors.filter((f) => f.points > 0).slice(0, 2).map((f) => f.label).join("、")}`, pointsTo: "詐騙" });
  if (chat?.riskLevel === "low") evidence.push({ source: "對話", text: "客戶分享的對話判定為正常", pointsTo: "正常" });

  let recommendation: Recommendation = "call_customer";
  if (d.watch || (chat?.riskLevel === "high" && chat.accountCheck === "match")) recommendation = "confirm_fraud";
  else if (chat?.riskLevel === "high" || careHits.length >= 2) recommendation = "reject";
  else if (chat?.riskLevel === "low" && !careHits.length) recommendation = "release";
  return {
    recommendation,
    confidence: recommendation === "confirm_fraud" ? "high" : "medium",
    headline: { confirm_fraud: "詐騙證據明確", reject: "多項詐騙特徵，建議先不扣款", call_customer: "資訊不足，請先與客戶確認", release: "未見詐騙證據" }[recommendation],
    evidence: evidence.slice(0, 6),
    conflicts: chat?.verifyNotes ?? [],
    callScript: ["請問這筆錢是要轉給誰、做什麼用？", "有沒有人在電話或 LINE 上教您操作，或要您不要告訴家人？"],
    engine: "rules",
  };
}

/** 明確的詐騙訊號（給安全規則用） */
function strongSignals(d: CaseData) {
  const risk = d.guards.findLast((g) => g.guard === "risk")?.detail as RiskDetail | undefined;
  const pts = (key: string) => risk?.factors.find((f) => f.key === key)?.points ?? 0;
  const chat = d.chats[0]?.result;
  const list: string[] = [];
  if (d.watch) list.push("收款帳戶在警示名單");
  if (chat?.riskLevel === "high") list.push("對話判定高風險");
  if (chat?.accountCheck === "match" && chat.riskLevel !== "low") list.push("對話要求轉入的就是本筆收款帳號");
  if (pts("care_guided") > 0) list.push("有人指導操作");
  if (pts("care_secret") > 0) list.push("對方要求保密");
  if (pts("care_purpose") >= 40) list.push("要求繳保證金／解凍");
  if (pts("care_relation") >= 30) list.push("帳號是別人提供");
  if (pts("care_purpose") > 0 && pts("care_purpose") < 40 && pts("care_relation") > 0) list.push("投資用途且只在網路上認識收款人");
  return list;
}

const RANK: Record<Recommendation, number> = { release: 0, call_customer: 1, reject: 2, confirm_fraud: 3 };

/**
 * 安全規則：模型的建議不能比規則更寬鬆
 * - 警示帳戶，或對話高風險且帳號吻合 → 至少「確認詐騙」
 * - 兩項以上明確訊號 → 至少「拒絕」
 * - 一項明確訊號 → 不可「放行」
 */
function enforce(a: Assessment, d: CaseData): Assessment {
  const sig = strongSignals(d);
  const chat = d.chats[0]?.result;
  let min: Recommendation = "release";
  if (d.watch || (chat?.riskLevel === "high" && chat.accountCheck === "match")) min = "confirm_fraud";
  else if (sig.length >= 2) min = "reject";
  else if (sig.length === 1) min = "call_customer";
  if (RANK[a.recommendation] >= RANK[min]) return a;
  return {
    ...a,
    adjusted: `依安全規則由「${RECOMMENDATION_LABEL[a.recommendation]}」調整（明確訊號：${sig.join("、")}）`,
    recommendation: min,
  };
}

/** 輸出格式或規則改版時加一，舊的存檔就會重算 */
const VERSION = "3";

const inflight = new Map<string, Promise<Assessment>>();

export async function assessCase(d: CaseData): Promise<Assessment> {
  const input = facts(d);
  const hash = createHash("sha1").update(VERSION).update(SYSTEM).update(input).digest("hex");
  const cached = db().prepare("SELECT result FROM case_assessments WHERE transfer_id = ? AND input_hash = ?").get(d.c.id, hash) as
    | { result: string }
    | undefined;
  if (cached) return JSON.parse(cached.result);

  const key = d.c.id + hash;
  if (!inflight.has(key))
    inflight.set(
      key,
      run(d, input).then((raw) => {
        const a = enforce(raw, d);
        db()
          .prepare("INSERT OR REPLACE INTO case_assessments (transfer_id, input_hash, result, created_at) VALUES (?, ?, ?, ?)")
          .run(d.c.id, hash, JSON.stringify(a), a.createdAt);
        return a;
      }).finally(() => inflight.delete(key)),
    );
  return inflight.get(key)!;
}

async function run(d: CaseData, input: string): Promise<Assessment> {
  const started = Date.now();
  if (llmAvailable()) {
    try {
      const { model, id } = chatModel();
      const res = await generateText({
        model,
        system: SYSTEM,
        prompt: `以下是這筆被暫停轉帳的所有資料：\n\n${input}\n\n請給專員處理建議。`,
        output: Output.object({ schema: SCHEMA }),
        providerOptions: { openai: { reasoningEffort: "low" } },
      });
      return { ...res.output, evidence: res.output.evidence.slice(0, 6), engine: "llm", model: id, createdAt: new Date().toISOString(), latencyMs: Date.now() - started };
    } catch (e) {
      console.error("[assess] 綜合判斷失敗，改用規則：", e instanceof Error ? e.message : e);
    }
  }
  return { ...rules(d), createdAt: new Date().toISOString(), latencyMs: Date.now() - started };
}
