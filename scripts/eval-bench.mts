// 外部題庫評測：testing100.md（50 詐騙／50 正常，單則訊息）
// 比較小燈和其他做法在同一份題目上的準確率、精確率、召回率
//   npm run eval:bench                       全部跑
//   npm run eval:bench -- --only=ours,cofacts 指定要跑的組別
//
// 組別：
//   ours        小燈（LLM＋165 手法知識庫＋原文核對），與正式機相同設定
//   ours-nokb   小燈但不用知識庫（看知識庫的貢獻）
//   rules       小燈的規則式備援（LLM 失效時）
//   llm-claude  通用 AI 助理：直接問 Claude「這是詐騙嗎」（同一個底層模型，沒有我們的流程）
//   llm-gpt     通用 AI 助理：直接問 GPT（OpenAI，一般人用 ChatGPT 查證的情境）
//   cofacts     Cofacts 真的假的（台灣 LINE 訊息查證資料庫，公開 API）
//
// 判定規則：小燈判為中／高風險 = 詐騙（中風險在實際流程會提醒客戶並加分）；另外列出只算高風險的結果
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
process.env.BANK_DB_PATH ??= path.join(process.cwd(), "data", "eval.db");

// ───────── 題庫 ─────────
interface Item {
  id: string;
  text: string;
  label: 0 | 1;
  category: string;
  part: string;
}
function loadItems(file: string): Item[] {
  const items: Item[] = [];
  let part = "";
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const h = line.match(/^##\s+(.+)/);
    if (h) part = h[1].replace(/（.*）$/, "").trim();
    const m = line.match(/^\|\s*(\d{3})\s*\|\s*(.+?)\s*\|\s*([01])\s*\|\s*(.+?)\s*\|\s*$/);
    if (m) items.push({ id: m[1], text: m[2].replace(/`/g, ""), label: Number(m[3]) as 0 | 1, category: m[4], part });
  }
  return items;
}
const ITEMS = loadItems(path.join(process.cwd(), "testing100.md"));
if (ITEMS.length !== 100) console.warn(`⚠ 題庫解析出 ${ITEMS.length} 題（預期 100）`);

// ───────── 各組別 ─────────
type Verdict = { pred: 0 | 1 | null; high?: 0 | 1; detail: string; ms: number }; // pred null = 無法判斷（例如資料庫查無）

const { analyzeConversation } = await import("../src/server/fraud/analyze");
const { generateText, Output } = await import("ai");
const { z } = await import("zod");
const { chatModel } = await import("../src/server/ai/model");

const BEDROCK = { LLM_PROVIDER: "bedrock", BEDROCK_MODEL: process.env.BENCH_BEDROCK_MODEL ?? "us.anthropic.claude-sonnet-5-5", AWS_PROFILE: process.env.AWS_PROFILE ?? "hackathon", AWS_REGION: "us-east-1" };

function ours(useKnowledge: boolean) {
  return async (it: Item): Promise<Verdict> => {
      // 只給訊息本身（和其他組別相同的輸入），不帶轉帳資訊
      const r = await analyzeConversation({ text: it.text, transfer: null, customer: null }, { useKnowledge });
      return {
        pred: r.riskLevel === "low" ? 0 : 1,
        high: r.riskLevel === "high" ? 1 : 0,
        detail: `${r.riskLevel}(${r.riskScore}) ${r.scamType}｜${r.summary}`,
        ms: r.latencyMs,
      };
  };
}

// 一般人把訊息貼給 AI 助理問「這是詐騙嗎」的情境：沒有知識庫、沒有特別的判斷流程
function plainLlm() {
  return async (it: Item): Promise<Verdict> => {
      const t0 = Date.now();
      const { model } = chatModel();
      const { output } = await generateText({
        model,
        output: Output.object({ schema: z.object({ isScam: z.boolean(), reason: z.string() }) }),
        prompt: `我收到這則訊息，這是詐騙嗎？請判斷並簡短說明理由。\n\n${it.text}`,
        providerOptions: { openai: { reasoningEffort: "low" } },
      });
      return { pred: output.isScam ? 1 : 0, detail: output.reason, ms: Date.now() - t0 };
  };
}

// Cofacts：找相似的已查證訊息，看查核者的結論（RUMOR = 不實／詐騙）
async function cofacts(it: Item): Promise<Verdict> {
  const t0 = Date.now();
  const query = `query($t:String){ListArticles(filter:{moreLikeThis:{like:$t,minimumShouldMatch:"30%"}},first:3){edges{score node{id articleReplies(status:NORMAL){replyType}}}}}`;
  const res = await fetch("https://api.cofacts.tw/graphql", {
    method: "POST",
    headers: { "content-type": "application/json", "x-app-id": "RUMORS_SITE" },
    body: JSON.stringify({ query, variables: { t: it.text } }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Cofacts HTTP ${res.status}`);
  const j = (await res.json()) as { data?: { ListArticles: { edges: { score: number; node: { id: string; articleReplies: { replyType: string }[] } }[] } } };
  const hit = j.data?.ListArticles.edges.find((e) => e.node.articleReplies.length > 0);
  if (!hit) return { pred: null, detail: "查無相似的已查證訊息", ms: Date.now() - t0 };
  const types = hit.node.articleReplies.map((r) => r.replyType);
  const rumor = types.filter((t) => t === "RUMOR").length;
  const notRumor = types.filter((t) => t === "NOT_RUMOR").length;
  const pred = rumor > notRumor ? 1 : notRumor > rumor ? 0 : null;
  return { pred, detail: `相似文章 ${hit.node.id}（相似度 ${hit.score.toFixed(1)}）：${types.join("/")}`, ms: Date.now() - t0 };
}

// env：這組執行期間的環境變數（整組開始前設定一次，不在並行呼叫之間切換）
const GROUPS: Record<string, { name: string; run: (it: Item) => Promise<Verdict>; concurrency: number; env?: Record<string, string> }> = {
  ours: { name: "小燈（LLM＋知識庫）", run: ours(true), concurrency: 5, env: BEDROCK },
  "ours-nokb": { name: "小燈（不用知識庫）", run: ours(false), concurrency: 5, env: BEDROCK },
  rules: { name: "小燈規則式備援", run: ours(true), concurrency: 10, env: { FRAUD_FORCE_HEURISTIC: "1" } },
  "llm-claude": { name: "直接問 Claude Sonnet 5.5", run: plainLlm(), concurrency: 5, env: BEDROCK },
  "llm-gpt": { name: `直接問 ${process.env.OPENAI_MODEL ?? "gpt-5-mini"}`, run: plainLlm(), concurrency: 5, env: { LLM_PROVIDER: "openai" } },
  cofacts: { name: "Cofacts 真的假的", run: cofacts, concurrency: 2 },
};
const BASE_ENV = { LLM_PROVIDER: process.env.LLM_PROVIDER, FRAUD_FORCE_HEURISTIC: process.env.FRAUD_FORCE_HEURISTIC };

// ───────── 執行 ─────────
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>) {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
        process.stdout.write(".");
      }
    }),
  );
  process.stdout.write("\n");
  return out;
}

function metrics(items: Item[], preds: (0 | 1 | null)[]) {
  let tp = 0, fp = 0, tn = 0, fn = 0, unknown = 0;
  items.forEach((it, i) => {
    const p = preds[i];
    if (p === null) unknown++;
    const y = p ?? 0; // 判斷不了 = 沒有攔下
    if (it.label === 1 && y === 1) tp++;
    else if (it.label === 0 && y === 1) fp++;
    else if (it.label === 0 && y === 0) tn++;
    else fn++;
  });
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + fn ? tp / (tp + fn) : 0;
  return {
    accuracy: (tp + tn) / items.length,
    precision,
    recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    tp, fp, tn, fn, unknown,
  };
}

const only = opt("only")?.split(",");
const selected = Object.entries(GROUPS).filter(([k]) => !only || only.includes(k));
const results: Record<string, { name: string; metrics: ReturnType<typeof metrics>; highOnly?: ReturnType<typeof metrics>; avgMs: number; errors: number; rows: (Verdict & { id: string; label: number; error?: string })[] }> = {};

for (const [key, g] of selected) {
  for (const [k, v] of Object.entries({ ...BASE_ENV, ...g.env })) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  process.stdout.write(`\n${g.name} `);
  let errors = 0;
  const rows = await pool(ITEMS, g.concurrency, async (it): Promise<Verdict & { id: string; label: number; error?: string }> => {
    try {
      return { id: it.id, label: it.label, ...(await g.run(it)) };
    } catch (e) {
      errors++;
      return { id: it.id, label: it.label, pred: null, detail: "", ms: 0, error: e instanceof Error ? e.message : String(e) };
    }
  });
  const hasHigh = rows.some((r) => r.high !== undefined);
  results[key] = {
    name: g.name,
    metrics: metrics(ITEMS, rows.map((r) => r.pred)),
    highOnly: hasHigh ? metrics(ITEMS, rows.map((r) => (r.high ?? r.pred) as 0 | 1 | null)) : undefined,
    avgMs: Math.round(rows.reduce((s, r) => s + r.ms, 0) / rows.length),
    errors,
    rows,
  };
}

// ───────── 報表 ─────────
const pc = (x: number) => `${(x * 100).toFixed(0)}%`.padStart(5);
console.log(`\n題庫：testing100.md（${ITEMS.filter((i) => i.label === 1).length} 詐騙／${ITEMS.filter((i) => i.label === 0).length} 正常）\n`);
console.log("組別".padEnd(22, "　"), "準確率  精確率  召回率   F1   漏抓 誤判 無結果 平均耗時");
for (const r of Object.values(results)) {
  const m = r.metrics;
  console.log(
    r.name.padEnd(22, "　"),
    pc(m.accuracy), "  ", pc(m.precision), "  ", pc(m.recall), "  ", pc(m.f1),
    String(m.fn).padStart(4), String(m.fp).padStart(4), String(m.unknown).padStart(5),
    `${(r.avgMs / 1000).toFixed(1)}s`.padStart(8),
    r.errors ? `（${r.errors} 題呼叫失敗）` : "",
  );
  if (r.highOnly) {
    const h = r.highOnly;
    console.log("　只算高風險".padEnd(22, "　"), pc(h.accuracy), "  ", pc(h.precision), "  ", pc(h.recall), "  ", pc(h.f1), String(h.fn).padStart(4), String(h.fp).padStart(4));
  }
}

// 分題組
const parts = [...new Set(ITEMS.map((i) => i.part))];
console.log("\n各題組準確率：");
for (const p of parts) {
  const idx = ITEMS.map((it, i) => (it.part === p ? i : -1)).filter((i) => i >= 0);
  const cells = Object.values(results).map((r) => {
    const ok = idx.filter((i) => (r.rows[i].pred ?? 0) === ITEMS[i].label).length;
    return `${r.name.slice(0, 8)} ${ok}/${idx.length}`;
  });
  console.log(`  ${p}\n    ${cells.join("　")}`);
}

if (results.ours) {
  console.log("\n小燈判錯的題目：");
  results.ours.rows.forEach((r, i) => {
    if ((r.pred ?? 0) !== ITEMS[i].label)
      console.log(`  ${r.id} 標註 ${ITEMS[i].label ? "詐騙" : "正常"}（${ITEMS[i].category}）→ ${r.error ?? r.detail}`);
  });
}

const outDir = path.join(process.cwd(), "eval", "results");
mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, `bench-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify({ dataset: "testing100.md", items: ITEMS, results }, null, 2));
console.log(`\n完整結果：${path.relative(process.cwd(), file)}`);
