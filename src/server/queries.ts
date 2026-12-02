import { db } from "./db";

export interface Account {
  account_no: string;
  user_id: string;
  type: string;
  balance: number;
}

export interface Txn {
  id: string;
  account_no: string;
  direction: "debit" | "credit";
  amount: number;
  balance_after: number;
  category: string;
  counterparty_bank: string | null;
  counterparty_account: string | null;
  counterparty_name: string | null;
  memo: string;
  transfer_id: string | null;
  created_at: string;
}

export interface Payee {
  id: string;
  user_id: string;
  bank_code: string;
  account_no: string;
  name: string;
  nickname: string | null;
  designated: number;
  created_at: string;
}

export interface Transfer {
  id: string;
  user_id: string;
  from_account: string;
  to_bank: string;
  to_account: string;
  to_name: string;
  amount: number;
  memo: string;
  designated: number;
  status: "pending_otp" | "completed" | "held" | "rejected" | "cancelled";
  otp_code: string | null;
  otp_expires_at: string | null;
  guard_results: string;
  status_reason: string | null;
  created_at: string;
  completed_at: string | null;
}

export function getAccounts(userId: string) {
  return db().prepare("SELECT * FROM accounts WHERE user_id = ? ORDER BY opened_at").all(userId) as unknown as Account[];
}

export function getAccount(accountNo: string) {
  return db().prepare("SELECT * FROM accounts WHERE account_no = ?").get(accountNo) as Account | undefined;
}

export function getTransactions(userId: string, opts: { limit?: number; direction?: "debit" | "credit" } = {}) {
  const where = opts.direction ? "AND t.direction = ?" : "";
  const params: (string | number)[] = [userId];
  if (opts.direction) params.push(opts.direction);
  params.push(opts.limit ?? 200);
  return db()
    .prepare(
      `SELECT t.* FROM transactions t JOIN accounts a ON a.account_no = t.account_no
       WHERE a.user_id = ? ${where} ORDER BY t.created_at DESC LIMIT ?`,
    )
    .all(...params) as unknown as Txn[];
}

export function getPayees(userId: string) {
  return db()
    .prepare("SELECT * FROM payees WHERE user_id = ? ORDER BY designated DESC, created_at")
    .all(userId) as unknown as Payee[];
}

export function getTransfer(id: string, userId: string) {
  return db().prepare("SELECT * FROM transfers WHERE id = ? AND user_id = ?").get(id, userId) as Transfer | undefined;
}

export function getRecentTransfers(userId: string, limit = 20) {
  return db()
    .prepare("SELECT * FROM transfers WHERE user_id = ? AND status != 'pending_otp' ORDER BY created_at DESC LIMIT ?")
    .all(userId, limit) as unknown as Transfer[];
}
