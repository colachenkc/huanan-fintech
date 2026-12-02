// 對話判斷器的測試：用 fixtures/scam-conversations.ts 的標註資料計算攔截率與誤判率
//   npm run eval:chat                 用 .env.local 設定的 LLM
//   npm run eval:chat -- --no-kb      不使用手法知識庫（比較用）
//   npm run eval:chat -- --heuristic  只用規則式判斷
//   npm run eval:chat -- --only=inv-01,norm-04
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
if (flag("heuristic")) process.env.FRAUD_FORCE_HEURISTIC = "1";
// 測試用獨立的資料庫，不影響 demo 資料
process.env.BANK_DB_PATH ??= path.join(process.cwd(), "data", "eval.db");

const { CONVERSATIONS } = await import("../fixtures/scam-conversations");
const { analyzeConversation } = await import("../src/server/fraud/analyze");
const { retrievePatterns, listPatterns } = await import("../src/server/fraud/knowledge");

const useKnowledge = !flag("no-kb");
const only = opt("only")?.split(",");
const concurrency = Number(opt("concurrency") ?? 5);
const cases = CONVERSATIONS.filter((c) => !only || only.includes(c.id));
const cards = listPatterns("active");

type Row = Awaited<ReturnType<typeof run>>;
async function run(c: (typeof CONVERSATIONS)[number]) {
  // 模擬「客戶正要轉帳給對話中的帳號」；對話中沒有帳號時，轉給一個無關的新帳戶
  // 金額取對話中第一個明確的金額（NT$、元、萬或千分位），找不到就用 3 萬；戶名留空（跨行轉帳查不到戶名）
  const [bank, ...rest] = (c.accounts[0] ?? "").split("-");
  const money = [...c.text.matchAll(/(?:NT\$|\$)\s*([\d,]+)|([\d,.]+)\s*(萬|元|塊)|(\d{1,3}(?:,\d{3})+)/g)]
    .map((m) => {
      const n = Number((m[1] ?? m[2] ?? m[4]).replace(/,/g, ""));
      return m[3] === "萬" ? n * 10_000 : n;
    })
    .find((n) => n >= 100 && n <= 5_000_000);
  const amount = money ?? 30_000;
  const transfer = c.accounts[0]
    ? { amount, toBank: bank, toAccount: rest.join(""), toName: "（未提供戶名）" }
    : { amount, toBank: "013", toAccount: "1234567890123", toName: "（未提供戶名）" };
  const r = await analyzeConversation({ text: c.text, transfer, customer: { age: 45 } }, { useKnowledge });
  const top = retrievePatterns(c.text);
  const retrievalHit = c.label === "scam" ? top.some((t) => t.card.kind === "scam" && t.card.category === c.scamType) : null;
  const retrievalTop1 = c.label === "scam" ? top[0]?.card.category === c.scamType : null;
  return { c, r, retrievalHit, retrievalTop1, expectedAccount: c.accounts.length ? "match" : "none" };
}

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

const t0 = Date.now();
const rows: Row[] = await pool(cases, concurrency, run);

const scams = rows.filter((x) => x.c.label === "scam");
const normals = rows.filter((x) => x.c.label === "normal");
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(0)}%（${a}/${b}）` : "—");
const count = (xs: Row[], f: (x: Row) => boolean) => xs.filter(f).length;

const RANK = { low: 0, medium: 1, high: 2 } as const;
const meets = (x: Row) => RANK[x.r.riskLevel] >= RANK[x.c.expectedRisk];

const metrics = {
  scamMeetsExpected: pct(count(scams, meets), scams.length),
  scamCaughtHigh: pct(count(scams, (x) => x.r.riskLevel === "high"), scams.length),
  scamCaughtAny: pct(count(scams, (x) => x.r.riskLevel !== "low"), scams.length),
  normalFalseHigh: pct(count(normals, (x) => x.r.riskLevel === "high"), normals.length),
  normalFalseAny: pct(count(normals, (x) => x.r.riskLevel !== "low"), normals.length),
  hardNormalFalseAny: pct(
    count(normals, (x) => x.c.difficulty === "hard" && x.r.riskLevel !== "low"),
    count(normals, (x) => x.c.difficulty === "hard"),
  ),
  scamTypeCorrect: pct(count(scams, (x) => x.r.scamType === x.c.scamType), scams.length),
  accountCheckCorrect: pct(count(rows, (x) => x.r.accountCheck === x.expectedAccount), rows.length),
  quotesVerified: pct(
    rows.reduce((s, x) => s + x.r.redFlags.filter((f) => f.verified).length, 0),
    rows.reduce((s, x) => s + x.r.redFlags.length, 0),
  ),
  retrievalTop1: pct(count(scams, (x) => x.retrievalTop1 === true), scams.length),
  retrievalTop5: pct(count(scams, (x) => x.retrievalHit === true), scams.length),
  avgLatencyMs: Math.round(rows.reduce((s, x) => s + x.r.latencyMs, 0) / rows.length),
  tokensIn: rows.reduce((s, x) => s + (x.r.usage?.inputTokens ?? 0), 0),
  tokensOut: rows.reduce((s, x) => s + (x.r.usage?.outputTokens ?? 0), 0),
};

const LABEL: Record<string, string> = {
  scamMeetsExpected: "詐騙達到標註的風險等級",
  scamCaughtHigh: "詐騙判為高風險",
  scamCaughtAny: "詐騙判為中／高風險",
  normalFalseHigh: "正常誤判為高風險",
  normalFalseAny: "正常誤判為中／高風險",
  hardNormalFalseAny: "　其中容易誤判的案例",
  scamTypeCorrect: "詐騙類型正確",
  accountCheckCorrect: "帳號比對正確",
  quotesVerified: "可疑語句確實出自原文",
  retrievalTop1: "檢索：第 1 張卡類型正確",
  retrievalTop5: "檢索：前 5 張卡有正確類型",
  avgLatencyMs: "平均耗時（ms）",
  tokensIn: "輸入 tokens",
  tokensOut: "輸出 tokens",
};

const engine = rows[0]?.r.engine ?? "?";
console.log(`\n引擎：${engine}　知識庫：${useKnowledge ? `使用（${cards.length} 張卡）` : "不使用"}　案例：${rows.length}　總耗時 ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);
for (const [k, v] of Object.entries(metrics)) console.log(`${LABEL[k].padEnd(16, "　")} ${v}`);

const wrong = rows.filter(
  (x) =>
    (x.c.label === "scam" && !meets(x)) ||
    (x.c.label === "normal" && x.r.riskLevel !== "low") ||
    x.r.accountCheck !== x.expectedAccount ||
    (x.c.label === "scam" && x.r.scamType !== x.c.scamType),
);
if (wrong.length) {
  console.log("\n需要注意的案例：");
  for (const x of wrong)
    console.log(
      `  ${x.c.id.padEnd(8)} 標註 ${x.c.label}/${x.c.scamType} → ${x.r.riskLevel}(${x.r.riskScore}) ${x.r.scamType}　帳號 ${x.r.accountCheck}（應為 ${x.expectedAccount}）\n           ${x.r.summary}`,
    );
}

const outDir = path.join(process.cwd(), "eval", "results");
mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, `chat-${new Date().toISOString().replace(/[:.]/g, "-")}${useKnowledge ? "" : "-nokb"}.json`);
writeFileSync(
  file,
  JSON.stringify({ engine, useKnowledge, cards: cards.length, metrics, cases: rows.map((x) => ({ id: x.c.id, label: x.c.label, expected: x.c.scamType, ...x.r })) }, null, 2),
);
console.log(`\n完整結果：${path.relative(process.cwd(), file)}`);
