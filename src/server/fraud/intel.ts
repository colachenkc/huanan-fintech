// 知識庫自動更新：抓 165 反詐騙公開資料（或專員手動貼上的新聞／案例）→ AI 整理成「待審核」手法卡 → 專員確認後上架
//
// 資料來源（同步時兩個都抓，依案例日期由新到舊整理）：
// 1. 刑事局「165 打詐儀錶板」每週發布的受騙案例（被害人自述＋手法分析＋預防方法），主要來源
//    https://165dashboard.tw/ ── 用的是儀錶板網頁本身讀取的資料介面，不是正式開放資料 API，格式可能變動
// 2. 政府資料開放平臺「165反詐騙諮詢專線－詐騙闢謠專區」（CSV，免授權碼），備用來源；更新很少，只整理近 3 年
//    https://data.gov.tw/dataset/38262
// 新卡片一律先是 pending，專員按「上架」才會進入檢索（避免 AI 整理錯誤直接影響判斷）
import { createHash } from "node:crypto";
import { generateText, Output } from "ai";
import { z } from "zod";
import { chatModel, llmAvailable } from "../ai/model";
import { db, newId } from "../db";
import { formatCard, listPatterns, retrievePatterns, type PatternCard } from "./knowledge";
import { SCAM_CATEGORIES } from "./patterns-seed";

export const SOURCE_165 = {
  name: "165 反詐騙諮詢專線－詐騙闢謠專區",
  page: "https://data.gov.tw/dataset/38262",
  csv: "https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/4F4DF9A5-DF4C-4EE8-A50D-869347D38D9E/resource/11030821-3A13-41BA-8260-F78CA83AB5AA/download",
};

export const SOURCE_DASHBOARD = {
  name: "刑事局 165 打詐儀錶板",
  page: "https://165dashboard.tw/",
  api: "https://165dashboard.tw/CIB_DWS_API/api/CaseStudy/GetDailyCaseStudyList",
};

export type IntelSource = "165dash" | "165" | "manual";

/** 只整理這段時間內發布的資料（闢謠專區有 2017 年的舊資料） */
const MAX_AGE_DAYS = 3 * 365;

export const SOURCE_LABEL: Record<IntelSource, string> = { "165dash": "165 打詐儀錶板", "165": "165 闢謠專區", manual: "專員匯入" };
const SOURCE_FULL_NAME: Record<IntelSource, string> = { "165dash": SOURCE_DASHBOARD.name, "165": SOURCE_165.name, manual: "專員匯入" };

export type IntelStatus = "new" | "drafted" | "duplicate" | "irrelevant" | "failed";

export interface IntelItem {
  id: string;
  source: IntelSource;
  title: string;
  published_at: string | null;
  content: string;
  url: string | null;
  status: IntelStatus;
  pattern_id: string | null;
  note: string | null;
  created_by: string | null;
  fetched_at: string;
  processed_at: string | null;
}

export interface SyncRun {
  id: string;
  trigger: "schedule" | "manual";
  started_at: string;
  finished_at: string | null;
  fetched: number;
  new_items: number;
  processed: number;
  drafted: number;
  error: string | null;
}

// ───────── 抓取與解析 ─────────

/** 解析 CSV（支援引號內的逗號、換行與 "" 跳脫） */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

const clean = (s: string) =>
  s
    .replace(/�/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** 165 的「編號」會隨新資料重排，所以用「標題＋發佈時間」產生穩定的 id */
const itemId = (prefix: string, ...parts: string[]) => `${prefix}:${createHash("sha1").update(parts.join("|")).digest("hex").slice(0, 12)}`;

type FetchedItem = Omit<IntelItem, "status" | "pattern_id" | "note" | "created_by" | "fetched_at" | "processed_at">;

const UA = { "user-agent": "lighthouse-bank-demo/1.0" };

/** 165 打詐儀錶板：最新的受騙案例（約每週一則，一次回傳最近 10 則） */
export async function fetchDashboard(): Promise<FetchedItem[]> {
  // 儀錶板以「台北時間當天 0 點」的 UTC 時間查詢
  const d = new Date(Date.now() + 8 * 3600e3);
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - 8 * 3600e3).toISOString().replace(".000", "");
  const res = await fetch(`${SOURCE_DASHBOARD.api}?date=${encodeURIComponent(date)}`, { signal: AbortSignal.timeout(20_000), headers: UA });
  if (!res.ok) throw new Error(`165 打詐儀錶板讀取失敗（HTTP ${res.status}）`);
  const json = (await res.json()) as {
    isSuccess?: boolean;
    body?: { Id: string; CaseTitle: string; CaseContent: string; CaseDate: string; TacticAnalysis?: string; PreventionTips?: string; FraudMethod?: string }[];
  };
  if (!Array.isArray(json.body)) throw new Error("165 打詐儀錶板資料格式改變");
  return json.body
    .filter((c) => c.Id && c.CaseTitle && c.CaseContent)
    .map((c) => ({
      id: `165dash:${c.Id}`,
      source: "165dash" as const,
      title: clean(c.CaseTitle).replace(/\s+/g, " "),
      published_at: c.CaseDate ? new Date(c.CaseDate).toISOString() : null,
      content: [
        c.FraudMethod && `【官方手法分類】${c.FraudMethod}`,
        `【被害人自述】\n${clean(c.CaseContent)}`,
        c.TacticAnalysis && `【手法分析】\n${clean(c.TacticAnalysis)}`,
        c.PreventionTips && `【預防方法】\n${clean(c.PreventionTips)}`,
      ]
        .filter(Boolean)
        .join("\n\n")
        .slice(0, 4000),
      url: SOURCE_DASHBOARD.page,
    }));
}

/** 165 闢謠專區（政府開放資料 CSV） */
export async function fetch165(): Promise<FetchedItem[]> {
  const res = await fetch(SOURCE_165.csv, { signal: AbortSignal.timeout(20_000), headers: UA });
  if (!res.ok) throw new Error(`165 資料下載失敗（HTTP ${res.status}）`);
  const rows = parseCsv(await res.text());
  const header = rows.shift() ?? [];
  const col = (name: string) => header.findIndex((h) => h.trim() === name);
  const [iTitle, iTime, iBody] = [col("標題"), col("發佈時間"), col("發佈內容")];
  if (iTitle < 0 || iBody < 0) throw new Error("165 資料格式改變，找不到「標題／發佈內容」欄位");
  return rows
    .filter((r) => r[iTitle]?.trim() && r[iBody]?.trim())
    .map((r) => {
      const title = clean(r[iTitle]);
      const time = r[iTime]?.trim() || null;
      return {
        id: itemId("165", title, time ?? ""),
        source: "165" as const,
        title,
        // 「2023/08/07 10:17」視為台北時間
        published_at: time ? new Date(time.replace(/\//g, "-").replace(" ", "T") + ":00+08:00").toISOString() : null,
        content: clean(r[iBody]).slice(0, 4000),
        url: SOURCE_165.page,
      };
    });
}

// ───────── AI 整理成手法卡 ─────────

const DRAFT_SCHEMA = z.object({
  relevant: z.boolean().describe("這則內容是否描述了一種「民眾可能被騙而轉帳或交出資料」的詐騙手法。單純統計、活動宣傳、破案新聞為 false"),
  duplicateOf: z.string().nullable().describe("如果手法已經被「既有手法卡」完整涵蓋，填那張卡的 id（例如 pt-inv-teacher）；有新的話術或管道就填 null"),
  reason: z.string().describe("一句話說明判斷理由，給審核專員看"),
  category: z.enum(SCAM_CATEGORIES),
  name: z.string().describe("手法名稱，10 字以內，例如「假冒台電簡訊繳費」"),
  summary: z.string().describe("2–3 句說明詐騙流程"),
  tactics: z.array(z.string()).describe("詐騙者常說的話或手段，3–5 項，每項 25 字內"),
  redFlags: z.array(z.string()).describe("民眾或銀行可以辨識的關鍵特徵，3–5 項，每項 25 字內"),
  distinguish: z.string().describe("和正常情境（真的客服、家人、銀行）怎麼分辨，1–2 句"),
  example: z.string().describe("改寫的典型對話片段 2–4 行，格式「對方：…」「我：…」，不可照抄原文中的真實電話、網址或帳號"),
});

const DRAFT_SYSTEM = `你是銀行防詐團隊的分析師，負責把 165 受騙案例、反詐騙宣導或新聞整理成「詐騙手法卡」，供 AI 判斷客戶對話時參考。
規則：
1. 只根據提供的內容整理，不要加入內容沒提到的細節。
2. 先判斷內容是否描述一種詐騙手法（relevant）。如果只是統計數字、活動、破案消息，relevant=false，其餘欄位隨意填寫最接近的值。
3. 和「既有手法卡」比對：如果核心話術、管道與要求都已被某張卡涵蓋，duplicateOf 填該卡 id；有明顯新的話術、冒充對象或管道就填 null。
4. 用繁體中文，語氣客觀精簡。`;

/** 把一則情資整理成手法卡；回傳更新後的狀態 */
async function processItem(item: IntelItem): Promise<IntelStatus> {
  const now = () => new Date().toISOString();
  const setItem = (status: IntelStatus, patch: { pattern_id?: string | null; note?: string | null }) =>
    db()
      .prepare("UPDATE intel_items SET status = ?, pattern_id = ?, note = ?, processed_at = ? WHERE id = ?")
      .run(status, patch.pattern_id ?? null, patch.note ?? null, now(), item.id);

  const text = `${item.title}\n${item.content}`;
  const similar = retrievePatterns(text, { scam: 4, benign: 0 }).filter((r) => r.score > 0.05);
  // 也比對還在待審核的卡片，避免同一手法重複產生草稿
  const pending = listPatterns("pending").slice(-15);

  try {
    const { model } = chatModel();
    const res = await generateText({
      model,
      system: DRAFT_SYSTEM,
      prompt: [
        `【來源】${SOURCE_FULL_NAME[item.source]}${item.published_at ? `（${item.published_at.slice(0, 10)}）` : ""}`,
        `【標題】${item.title}`,
        `【內容】\n${item.content}`,
        "",
        "【既有手法卡（最相似的幾張）】",
        similar.map((r) => formatCard(r.card)).join("\n\n") || "（無）",
        pending.length ? `\n【待審核中的手法卡】\n${pending.map((c) => `[${c.id}] ${c.category}：${c.name}`).join("\n")}` : "",
      ].join("\n"),
      output: Output.object({ schema: DRAFT_SCHEMA }),
      providerOptions: { openai: { reasoningEffort: "low" } },
    });
    const o = res.output;
    const known = new Set([...similar.map((r) => r.card.id), ...pending.map((c) => c.id)]);

    if (!o.relevant) {
      setItem("irrelevant", { note: o.reason });
      return "irrelevant";
    }
    if (o.duplicateOf && known.has(o.duplicateOf)) {
      setItem("duplicate", { pattern_id: o.duplicateOf, note: o.reason });
      return "duplicate";
    }
    const fromSync = item.source !== "manual";
    const key = createHash("sha1").update(item.id).digest("hex").slice(0, 8);
    const id = `pt-${fromSync ? "165" : "man"}-${key}`;
    const sourceLabel = `${SOURCE_FULL_NAME[item.source]}：「${item.title}」${fromSync && item.published_at ? `（${item.published_at.slice(0, 10)}）` : ""}`;
    db()
      .prepare(
        `INSERT OR REPLACE INTO scam_patterns (id, kind, category, name, summary, tactics, red_flags, distinguish, example, source, source_url, status, created_by, created_at, updated_at)
         VALUES (?, 'scam', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      )
      .run(
        id,
        o.category,
        o.name,
        o.summary,
        JSON.stringify(o.tactics.slice(0, 5)),
        JSON.stringify(o.redFlags.slice(0, 5)),
        o.distinguish,
        o.example,
        sourceLabel,
        item.url,
        fromSync ? "sync-165" : item.created_by,
        now(),
        now(),
      );
    setItem("drafted", { pattern_id: id, note: o.reason });
    return "drafted";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[intel] 整理失敗：", item.id, msg);
    setItem("failed", { note: `AI 整理失敗：${msg.slice(0, 200)}` });
    return "failed";
  }
}

// ───────── 同步 165 ─────────

let running: Promise<SyncRun> | null = null;

/**
 * 讀取 165 打詐儀錶板＋闢謠專區 → 新的項目存起來 → 依案例日期由新到舊，最多整理 limit 則成手法卡草稿。
 * 其中一個來源失敗不影響另一個；兩個都失敗才算同步失敗。
 * 同一時間只會跑一次（排程與專員按鈕同時觸發時共用結果）。
 */
export function sync165(opts: { trigger: SyncRun["trigger"]; limit?: number }): Promise<SyncRun> {
  running ??= doSync(opts).finally(() => {
    running = null;
  });
  return running;
}

async function doSync({ trigger, limit = 5 }: { trigger: SyncRun["trigger"]; limit?: number }): Promise<SyncRun> {
  const conn = db();
  const run: SyncRun = { id: newId("sync"), trigger, started_at: new Date().toISOString(), finished_at: null, fetched: 0, new_items: 0, processed: 0, drafted: 0, error: null };
  conn.prepare("INSERT INTO intel_sync_runs (id, trigger, started_at) VALUES (?, ?, ?)").run(run.id, trigger, run.started_at);
  try {
    const results = await Promise.allSettled([fetchDashboard(), fetch165()]);
    const items = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason instanceof Error ? r.reason.message : String(r.reason)] : []));
    if (!items.length && errors.length) throw new Error(errors.join("；"));
    if (errors.length) console.warn("[intel] 部分來源讀取失敗：", errors.join("；"));
    run.fetched = items.length;
    const ins = conn.prepare(
      `INSERT OR IGNORE INTO intel_items (id, source, title, published_at, content, url, status, fetched_at) VALUES (?, ?, ?, ?, ?, ?, 'new', ?)`,
    );
    for (const it of items) run.new_items += Number(ins.run(it.id, it.source, it.title, it.published_at, it.content, it.url, run.started_at).changes);

    if (!llmAvailable()) throw new Error("AI 模型未設定，已下載資料但無法整理成手法卡");
    const todo = conn
      .prepare("SELECT * FROM intel_items WHERE source IN ('165dash', '165') AND status = 'new' AND published_at >= ? ORDER BY published_at DESC LIMIT ?")
      .all(cutoff(), limit) as unknown as IntelItem[];
    for (const it of todo) {
      const status = await processItem(it);
      run.processed++;
      if (status === "drafted") run.drafted++;
    }
  } catch (e) {
    run.error = e instanceof Error ? e.message : String(e);
    console.error("[intel] 165 同步失敗：", run.error);
  }
  run.finished_at = new Date().toISOString();
  conn
    .prepare("UPDATE intel_sync_runs SET finished_at = ?, fetched = ?, new_items = ?, processed = ?, drafted = ?, error = ? WHERE id = ?")
    .run(run.finished_at, run.fetched, run.new_items, run.processed, run.drafted, run.error, run.id);
  return run;
}

function cutoff() {
  return new Date(Date.now() - MAX_AGE_DAYS * 86_400_000).toISOString();
}

// ───────── 專員手動匯入 ─────────

export async function importManual(staffId: string, input: { title: string; content: string; url?: string }) {
  if (!llmAvailable()) throw new Error("AI 模型未設定，無法整理");
  const fetchedAt = new Date().toISOString();
  const id = itemId("manual", input.title, input.content.slice(0, 500), fetchedAt);
  db()
    .prepare(`INSERT INTO intel_items (id, source, title, content, url, status, created_by, fetched_at) VALUES (?, 'manual', ?, ?, ?, 'new', ?, ?)`)
    .run(id, input.title, input.content.slice(0, 4000), input.url || null, staffId, fetchedAt);
  const item = db().prepare("SELECT * FROM intel_items WHERE id = ?").get(id) as unknown as IntelItem;
  const status = await processItem(item);
  return db().prepare("SELECT * FROM intel_items WHERE id = ?").get(id) as unknown as IntelItem & { status: typeof status };
}

// ───────── 審核與查詢 ─────────

/** 上架（active）、退回（retired）或停用使用中的卡片 */
export function setPatternStatus(id: string, status: PatternCard["status"]) {
  db().prepare("UPDATE scam_patterns SET status = ?, updated_at = ? WHERE id = ?").run(status, new Date().toISOString(), id);
}

export function listIntel(limit = 30): IntelItem[] {
  return db()
    .prepare("SELECT * FROM intel_items ORDER BY COALESCE(processed_at, '') DESC, published_at DESC LIMIT ?")
    .all(limit) as unknown as IntelItem[];
}

export function intelStats() {
  const conn = db();
  const count = (sql: string) => (conn.prepare(sql).get() as { n: number }).n;
  return {
    activeScam: count("SELECT COUNT(*) AS n FROM scam_patterns WHERE status = 'active' AND kind = 'scam'"),
    activeBenign: count("SELECT COUNT(*) AS n FROM scam_patterns WHERE status = 'active' AND kind = 'benign'"),
    pending: count("SELECT COUNT(*) AS n FROM scam_patterns WHERE status = 'pending'"),
    from165: count("SELECT COUNT(*) AS n FROM scam_patterns WHERE status = 'active' AND created_by = 'sync-165'"),
    items: count("SELECT COUNT(*) AS n FROM intel_items WHERE source IN ('165dash', '165')"),
    fromDashboard: count("SELECT COUNT(*) AS n FROM intel_items WHERE source = '165dash'"),
    waiting: (conn.prepare("SELECT COUNT(*) AS n FROM intel_items WHERE source IN ('165dash', '165') AND status = 'new' AND published_at >= ?").get(cutoff()) as { n: number }).n,
    lastRun: (conn.prepare("SELECT * FROM intel_sync_runs ORDER BY started_at DESC LIMIT 1").get() as SyncRun | undefined) ?? null,
  };
}
