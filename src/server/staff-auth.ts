import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, newId } from "./db";

const COOKIE = "staff_sid";
const TTL_MS = 12 * 3600_000;

export interface Staff {
  id: string;
  username: string;
  name: string;
  title: string;
}

export async function staffLogin(username: string, password: string) {
  const s = db().prepare("SELECT id, password FROM staff WHERE username = ?").get(username) as { id: string; password: string } | undefined;
  if (!s || s.password !== password) return false; // demo：明文密碼
  const token = newId("ss") + crypto.randomUUID();
  const expires = new Date(Date.now() + TTL_MS);
  db().prepare("INSERT INTO staff_sessions (token, staff_id, expires_at) VALUES (?, ?, ?)").run(token, s.id, expires.toISOString());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", expires });
  return true;
}

export async function staffLogout() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM staff_sessions WHERE token = ?").run(token);
  store.delete(COOKIE);
}

export async function currentStaff(): Promise<Staff | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return (
    (db()
      .prepare(
        `SELECT s.id, s.username, s.name, s.title FROM staff_sessions x JOIN staff s ON s.id = x.staff_id
         WHERE x.token = ? AND x.expires_at > ?`,
      )
      .get(token, new Date().toISOString()) as Staff | undefined) ?? null
  );
}

export async function requireStaff(): Promise<Staff> {
  const s = await currentStaff();
  if (!s) redirect("/admin/login");
  return s;
}
