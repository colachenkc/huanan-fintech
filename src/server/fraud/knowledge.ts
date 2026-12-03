// 詐騙手法知識庫：讀取手法卡，並用「中文雙字詞 TF-IDF」找出和對話最相似的卡片
// 不需要 embedding API，換成 Bedrock 時不用改；卡片數量變多（上千張）再換成向量檢索即可
import { db } from "../db";
import type { ScamCategory } from "./patterns-seed";

export interface PatternCard {
  id: string;
  kind: "scam" | "benign";
  category: ScamCategory | "正常";
  name: string;
  summary: string;
  tactics: string[];
  redFlags: string[];
  distinguish: string;
  example: string;
  source: string;
  sourceUrl: string | null;
  status: "active" | "pending" | "retired";
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

interface Row {
  id: string;
  kind: string;
  category: string;
  name: string;
  summary: string;
  tactics: string;
  red_flags: string;
  distinguish: string;
  example: string;
  source: string;
  source_url: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

const toCard = (r: Row): PatternCard => ({
  id: r.id,
  kind: r.kind as PatternCard["kind"],
  category: r.category as PatternCard["category"],
  name: r.name,
  summary: r.summary,
  tactics: JSON.parse(r.tactics),
  redFlags: JSON.parse(r.red_flags),
  distinguish: r.distinguish,
  example: r.example,
  source: r.source,
  sourceUrl: r.source_url,
  status: r.status as PatternCard["status"],
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export function listPatterns(status: PatternCard["status"] | "all" = "active"): PatternCard[] {
  const rows =
    status === "all"
      ? db().prepare("SELECT * FROM scam_patterns ORDER BY kind DESC, category, created_at").all()
      : db().prepare("SELECT * FROM scam_patterns WHERE status = ? ORDER BY kind DESC, category, created_at").all(status);
  return (rows as unknown as Row[]).map(toCard);
}

/** 依 id 取手法卡（不論狀態；已停用的卡也要能在舊案件裡顯示） */
export function getPatterns(ids: string[]): Map<string, PatternCard> {
  const stmt = db().prepare("SELECT * FROM scam_patterns WHERE id = ?");
  const m = new Map<string, PatternCard>();
  for (const id of ids) {
    const r = stmt.get(id) as unknown as Row | undefined;
    if (r) m.set(id, toCard(r));
  }
  return m;
}

// ───────── 檢索 ─────────

/** 把文字切成中文雙字詞（bigram）與英文單字；數字和標點不計 */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const w of text.toLowerCase().match(/[a-z]{2,}/g) ?? []) out.push(w);
  for (const run of text.match(/[一-鿿]+/g) ?? []) {
    for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}

const cardText = (c: PatternCard) =>
  [c.name, c.summary, ...c.tactics, ...c.tactics, ...c.redFlags, c.example, c.kind === "benign" ? c.distinguish : ""].join(" ");

interface Index {
  key: string;
  cards: PatternCard[];
  idf: Map<string, number>;
  vecs: Map<string, number>[];
  norms: number[];
}
const caches = new Map<string, Index>(); // 依卡片狀態（active / pending）各一份

function tf(tokens: string[]) {
  const m = new Map<string, number>();
  for (const t of tokens) m.set(t, (m.get(t) ?? 0) + 1);
  return m;
}

function buildIndex(cards: PatternCard[], status: string): Index {
  const key = cards.map((c) => c.id + c.updatedAt).join("|");
  const cache = caches.get(status);
  if (cache?.key === key) return cache;
  const tfs = cards.map((c) => tf(tokenize(cardText(c))));
  const df = new Map<string, number>();
  for (const m of tfs) for (const t of m.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = new Map<string, number>();
  for (const [t, n] of df) idf.set(t, Math.log(1 + cards.length / n));
  const vecs = tfs.map((m) => {
    const v = new Map<string, number>();
    for (const [t, n] of m) v.set(t, (1 + Math.log(n)) * idf.get(t)!);
    return v;
  });
  const norms = vecs.map((v) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1);
  const built = { key, cards, idf, vecs, norms };
  caches.set(status, built);
  return built;
}

export interface Retrieved {
  card: PatternCard;
  score: number;
}

/** 找出最相似的詐騙手法卡與正常情境卡（預設只找使用中的卡；整理新情資時也會找待審核的卡來比對重複） */
export function retrievePatterns(query: string, opts: { scam?: number; benign?: number; status?: "active" | "pending" } = {}): Retrieved[] {
  const { scam = 5, benign = 2, status = "active" } = opts;
  const idx = buildIndex(listPatterns(status), status);
  const q = new Map<string, number>();
  for (const [t, n] of tf(tokenize(query))) {
    const w = idx.idf.get(t);
    if (w) q.set(t, (1 + Math.log(n)) * w);
  }
  const qNorm = Math.sqrt([...q.values()].reduce((s, x) => s + x * x, 0)) || 1;
  const scored = idx.cards.map((card, i) => {
    let dot = 0;
    for (const [t, w] of q) dot += w * (idx.vecs[i].get(t) ?? 0);
    return { card, score: +(dot / (qNorm * idx.norms[i])).toFixed(4) };
  });
  scored.sort((a, b) => b.score - a.score);
  return [
    ...scored.filter((s) => s.card.kind === "scam").slice(0, scam),
    ...scored.filter((s) => s.card.kind === "benign").slice(0, benign),
  ];
}

/** 給 LLM 看的手法卡文字 */
export function formatCard(c: PatternCard) {
  if (c.kind === "benign")
    return `[${c.id}]（正常情境）${c.name}\n說明：${c.summary}\n判斷重點：${c.distinguish}`;
  return [
    `[${c.id}]（${c.category}）${c.name}`,
    `說明：${c.summary}`,
    `常見話術：${c.tactics.join("／")}`,
    `關鍵特徵：${c.redFlags.join("／")}`,
    `和正常情境的區別：${c.distinguish}`,
  ].join("\n");
}
