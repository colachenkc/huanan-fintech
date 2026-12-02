import type { SessionUser } from "../auth";
import type { Account, Payee } from "../queries";

/**
 * Guard 的判斷結果，優先順序 block > hold > challenge > allow
 * - allow     放行
 * - challenge 需要額外確認才能放行（例如之後的 AI 關懷提問）
 * - hold      交易暫停，等銀行人工審核
 * - block     直接拒絕
 */
export type Decision = "allow" | "challenge" | "hold" | "block";

export interface TransferDraft {
  fromAccount: string;
  toBank: string;
  toAccount: string;
  toName: string;
  amount: number;
  memo: string;
}

export interface TransferContext {
  stage: "preview" | "confirm"; // preview = 使用者按「下一步」；confirm = 輸入 OTP 後、扣款前
  now: Date;
  transferId?: string; // confirm 階段才有
  /** 小燈關懷提問的回答（confirm 階段；中、高風險時客戶在驗證碼頁作答） */
  care?: {
    answers: Record<string, string>;
    asked: string[];
    /** 信任確認回答「不熟」時的佐證：uploaded = 已上傳對話截圖給小燈判讀；skipped = 略過 */
    evidence?: "uploaded" | "skipped";
  };
  user: SessionUser;
  from: Account;
  draft: TransferDraft;
  payee: Payee | null; // 若轉入帳號在常用/約定名單中
  designated: boolean;
  /** 非約定轉帳的今日/本月累計（已完成），用於限額 */
  usage: { nonDesignatedToday: number; nonDesignatedMonth: number; today: number };
}

export interface GuardResult {
  guard: string;
  decision: Decision;
  reason?: string; // 給使用者看的說明
  detail?: Record<string, unknown>; // 給後台/稽核看的資料
}

export interface TransferGuard {
  name: string;
  /** 只在特定階段執行（預設兩階段都跑） */
  stages?: TransferContext["stage"][];
  check(ctx: TransferContext): GuardResult | Promise<GuardResult>;
}
