// 網站密碼（HTTP Basic Auth）：部署到公開網址時，只讓知道密碼的隊友進入
// 設定 SITE_PASSWORD 才會啟用；本機開發沒設定就不影響。帳號欄位任意填，只檢查密碼。
import { NextResponse, type NextRequest } from "next/server";

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function proxy(request: NextRequest) {
  const password = process.env.SITE_PASSWORD;
  if (!password) return NextResponse.next();

  const header = request.headers.get("authorization") ?? "";
  if (header.startsWith("Basic ")) {
    try {
      const decoded = atob(header.slice(6));
      const given = decoded.slice(decoded.indexOf(":") + 1);
      if (safeEqual(given, password)) return NextResponse.next();
    } catch {
      // 格式錯誤就當作沒登入
    }
  }
  return new NextResponse("需要密碼才能進入", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="anxin-bank-demo", charset="UTF-8"' },
  });
}
