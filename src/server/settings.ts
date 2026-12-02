// 銀行後台可調整的轉帳防護設定（存在 settings 表，所有客戶共用）
import { db } from "./db";

export interface TrustCheckSetting {
  /** 是否啟用「新收款人信任確認」 */
  enabled: boolean;
  /** 轉給新收款人、金額達「非約定單筆額度」的幾 % 以上就觸發（10–100） */
  percent: number;
}

const DEFAULTS = { trustCheck: { enabled: true, percent: 50 } satisfies TrustCheckSetting };

function read<T>(key: keyof typeof DEFAULTS): T {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  if (!row) return DEFAULTS[key] as T;
  try {
    return { ...DEFAULTS[key], ...JSON.parse(row.value) } as T;
  } catch {
    return DEFAULTS[key] as T;
  }
}

export function getTrustCheck(): TrustCheckSetting {
  return read<TrustCheckSetting>("trustCheck");
}

export function setTrustCheck(value: TrustCheckSetting, staffId: string) {
  const v = { enabled: Boolean(value.enabled), percent: Math.min(100, Math.max(10, Math.round(value.percent / 10) * 10)) };
  db()
    .prepare("INSERT INTO settings (key, value, updated_by, updated_at) VALUES ('trustCheck', ?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at")
    .run(JSON.stringify(v), staffId, new Date().toISOString());
  return v;
}

export function trustCheckUpdatedAt() {
  return (db().prepare("SELECT updated_at, updated_by FROM settings WHERE key = 'trustCheck'").get() as { updated_at: string; updated_by: string | null } | undefined) ?? null;
}
