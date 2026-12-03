// 伺服器啟動時執行一次：正式環境排程「每天同步 165 打詐儀錶板與開放資料」，整理成待審核的手法卡
// 本機開發預設不跑（避免每次重啟都呼叫 AI）；要測試可設 INTEL_SYNC=1，要關閉可設 INTEL_SYNC=0
const DAY = 24 * 60 * 60 * 1000;

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // 一律用台灣時間：主機（EC2）預設是 UTC，不設的話畫面時間會差 8 小時、「今天」的轉帳限額也會從早上 8 點才重算
  process.env.TZ = "Asia/Taipei";
  const enabled = process.env.INTEL_SYNC ? process.env.INTEL_SYNC === "1" : process.env.NODE_ENV === "production";
  if (!enabled) return;

  const { sync165 } = await import("./server/fraud/intel");
  const run = () =>
    sync165({ trigger: "schedule", limit: 10 })
      .then((r) => console.log(`[intel] 165 同步完成：下載 ${r.fetched} 則、新增 ${r.new_items} 則、產生 ${r.drafted} 張草稿${r.error ? `（${r.error}）` : ""}`))
      .catch((e) => console.error("[intel] 165 同步失敗：", e));
  // 啟動 2 分鐘後先跑一次，之後每 24 小時一次
  setTimeout(run, 2 * 60 * 1000);
  setInterval(run, DAY);
}
