import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seedPatterns } from "./fraud/patterns-seed";
import { seed, seedBackoffice } from "./seed";

const DB_PATH = process.env.BANK_DB_PATH ?? path.join(process.cwd(), "data", "bank.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  name TEXT NOT NULL,
  age INTEGER NOT NULL,
  phone TEXT NOT NULL,
  persona TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS accounts (
  account_no TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  balance INTEGER NOT NULL,
  opened_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS payees (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  bank_code TEXT NOT NULL,
  account_no TEXT NOT NULL,
  name TEXT NOT NULL,
  nickname TEXT,
  designated INTEGER NOT NULL DEFAULT 0, -- 約定轉入帳號
  created_at TEXT NOT NULL,
  UNIQUE(user_id, bank_code, account_no)
);
CREATE TABLE IF NOT EXISTS transfers (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  from_account TEXT NOT NULL REFERENCES accounts(account_no),
  to_bank TEXT NOT NULL,
  to_account TEXT NOT NULL,
  to_name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  memo TEXT NOT NULL DEFAULT '',
  designated INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL, -- pending_otp | completed | held | rejected | cancelled
  otp_code TEXT,
  otp_expires_at TEXT,
  guard_results TEXT NOT NULL DEFAULT '[]', -- JSON: 每個 guard 的判斷，供之後攔截/稽核使用
  status_reason TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  account_no TEXT NOT NULL REFERENCES accounts(account_no),
  direction TEXT NOT NULL, -- debit | credit
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  category TEXT NOT NULL, -- transfer | salary | bill | atm | interest
  counterparty_bank TEXT,
  counterparty_account TEXT,
  counterparty_name TEXT,
  memo TEXT NOT NULL DEFAULT '',
  transfer_id TEXT REFERENCES transfers(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_no, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_user ON transfers(user_id, created_at DESC);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);

-- ───── 銀行後台 ─────
CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  name TEXT NOT NULL,
  title TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS staff_sessions (
  token TEXT PRIMARY KEY,
  staff_id TEXT NOT NULL REFERENCES staff(id),
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  transfer_id TEXT NOT NULL REFERENCES transfers(id),
  staff_id TEXT NOT NULL REFERENCES staff(id),
  action TEXT NOT NULL, -- release | reject | confirm_fraud
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
-- 警示帳戶（實務上來自 165 / 金融機構聯防平台；這裡由後台人工維護）
CREATE TABLE IF NOT EXISTS watchlist (
  bank_code TEXT NOT NULL,
  account_no TEXT NOT NULL,
  reason TEXT NOT NULL,
  source TEXT NOT NULL, -- seed | review | manual
  created_by TEXT,
  created_at TEXT NOT NULL,
  PRIMARY KEY (bank_code, account_no)
);

-- ───── 防詐模型 ─────
-- 詐騙手法知識庫（手法卡）。status: active 使用中 | pending 待審核（例如從 165 新案例自動產生）| retired 停用
CREATE TABLE IF NOT EXISTS scam_patterns (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL, -- scam | benign（容易誤判的正常情境）
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  summary TEXT NOT NULL,
  tactics TEXT NOT NULL, -- JSON string[]
  red_flags TEXT NOT NULL, -- JSON string[]
  distinguish TEXT NOT NULL,
  example TEXT NOT NULL,
  source TEXT NOT NULL,
  source_url TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- 小燈綜合判斷（給專員的建議）；input_hash 不同代表資料有變，需要重算
CREATE TABLE IF NOT EXISTS case_assessments (
  transfer_id TEXT PRIMARY KEY,
  input_hash TEXT NOT NULL,
  result TEXT NOT NULL, -- JSON Assessment
  created_at TEXT NOT NULL
);
-- 外部情資（165 打詐儀錶板案例、165 詐騙闢謠專區、專員手動匯入的新聞或案例）→ 由 AI 整理成待審核的手法卡
-- status: new 待處理 | drafted 已產生手法卡草稿 | duplicate 與既有手法重複 | irrelevant 非詐騙手法 | failed 處理失敗
CREATE TABLE IF NOT EXISTS intel_items (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL, -- 165dash | 165 | manual
  title TEXT NOT NULL,
  published_at TEXT,
  content TEXT NOT NULL,
  url TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  pattern_id TEXT,
  note TEXT,
  created_by TEXT,
  fetched_at TEXT NOT NULL,
  processed_at TEXT
);
-- 每次同步 165 的紀錄
CREATE TABLE IF NOT EXISTS intel_sync_runs (
  id TEXT PRIMARY KEY,
  trigger TEXT NOT NULL, -- schedule | manual
  started_at TEXT NOT NULL,
  finished_at TEXT,
  fetched INTEGER NOT NULL DEFAULT 0,
  new_items INTEGER NOT NULL DEFAULT 0,
  processed INTEGER NOT NULL DEFAULT 0,
  drafted INTEGER NOT NULL DEFAULT 0,
  error TEXT
);
-- 對話分析紀錄（客戶分享的對話 → AI 判斷結果）
CREATE TABLE IF NOT EXISTS chat_analyses (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id),
  transfer_id TEXT REFERENCES transfers(id),
  source TEXT NOT NULL, -- paste | file | image
  input_text TEXT NOT NULL,
  result TEXT NOT NULL, -- JSON ChatAnalysis
  engine TEXT NOT NULL, -- 例如 openai:gpt-5-mini 或 heuristic
  latency_ms INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_chat_transfer ON chat_analyses(transfer_id);
-- 銀行後台可調整的設定（key → JSON 值），例如轉帳信任確認的觸發比例
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by TEXT,
  updated_at TEXT NOT NULL
);
`;

const g = globalThis as unknown as { __bankDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (g.__bankDb) return g.__bankDb;
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const conn = new DatabaseSync(DB_PATH);
  conn.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  conn.exec(SCHEMA);
  const { n } = conn.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (n === 0) seed(conn);
  const { s } = conn.prepare("SELECT COUNT(*) AS s FROM staff").get() as { s: number };
  if (s === 0) seedBackoffice(conn);
  const { p } = conn.prepare("SELECT COUNT(*) AS p FROM scam_patterns").get() as { p: number };
  if (p === 0) seedPatterns(conn);
  g.__bankDb = conn;
  return conn;
}

/** 清空並重新產生 demo 資料（手法知識庫保留，不會被清掉） */
export function resetDatabase() {
  const conn = db();
  conn.exec("PRAGMA foreign_keys = OFF;");
  for (const t of ["case_assessments", "chat_analyses", "reviews", "staff_sessions", "staff", "watchlist", "sessions", "transactions", "transfers", "payees", "accounts", "users"])
    conn.exec(`DELETE FROM ${t};`);
  conn.exec("PRAGMA foreign_keys = ON;");
  seed(conn);
  seedBackoffice(conn);
}

/** 在單一 SQLite transaction 中執行，失敗自動 rollback */
export function tx<T>(fn: () => T): T {
  const conn = db();
  conn.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    conn.exec("COMMIT");
    return out;
  } catch (e) {
    conn.exec("ROLLBACK");
    throw e;
  }
}

export function newId(prefix: string) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}
