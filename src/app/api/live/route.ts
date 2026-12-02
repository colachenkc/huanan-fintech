// 桌機 Demo 的「小燈幕後看板」每 1.5 秒讀一次：目前登入客戶最近的轉帳評分與對話判讀
import { currentUser } from "@/server/auth";
import { liveSnapshot } from "@/server/live";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ user: null, transfer: null, chat: null }, { headers: { "cache-control": "no-store" } });
  return Response.json({ user: { name: user.name, age: user.age }, ...liveSnapshot(user.id) }, { headers: { "cache-control": "no-store" } });
}
