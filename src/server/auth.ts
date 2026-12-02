import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, newId } from "./db";

const COOKIE = "sid";
const TTL_MS = 8 * 3600_000;

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  age: number;
  phone: string;
}

export async function login(username: string, password: string): Promise<boolean> {
  const user = db().prepare("SELECT id, password FROM users WHERE username = ?").get(username) as
    | { id: string; password: string }
    | undefined;
  if (!user || user.password !== password) return false; // demo：明文密碼，正式環境請改 hash
  const token = newId("s") + crypto.randomUUID();
  const expires = new Date(Date.now() + TTL_MS);
  db().prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)").run(token, user.id, expires.toISOString());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires });
  return true;
}

export async function logout() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token = ?").run(token);
  store.delete(COOKIE);
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = db()
    .prepare(
      `SELECT u.id, u.username, u.name, u.age, u.phone FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.expires_at > ?`,
    )
    .get(token, new Date().toISOString()) as SessionUser | undefined;
  return row ?? null;
}

/** 需要登入的頁面與 Server Action 都要呼叫 */
export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}
