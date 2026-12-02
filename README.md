# 🏦 燈塔銀行：模擬轉帳平台

臺大×華南 金融科技黑客松 2026 · 賽道二 AI for Trust & Safety

這是一個模擬的行動網銀，用來實驗轉帳攔截功能。「燈塔銀行」（代碼 998）是虛構的銀行，所有人名和帳號也都是虛構的。

## 快速開始

```bash
npm install
npm run dev        # http://localhost:3000
```

Demo 帳號的密碼都是 `demo1234`，登入頁點選帳號就會自動帶入。

| 帳號 | 客戶 | 特性 |
|---|---|---|
| `mei` | 莊予睿 68 歲 | 退休長輩，餘額 125 萬，平常只有小額繳費和轉給女兒 |
| `ming` | 劉志翎 24 歲 | 社會新鮮人，月薪 3.8 萬，租屋 |
| `hao` | 陳彥臻 45 歲 | 科技業主管，常有大額轉帳 |
| `ting` | 彥臻陳 20 歲 | 大學生，只有小額交易 |

**銀行審核後台**：http://localhost:3000/admin（帳號 `staff`，密碼 `demo1234`，登入頁已預先帶入）

資料存在 `data/bank.db`（SQLite，第一次啟動時自動建立）。要重置資料，可以按登入頁底部的「重置 Demo 資料」，或直接刪掉 `data/` 資料夾。

## 功能

- **首頁**：存款總額、帳戶列表、近期交易
- **轉帳**：選擇約定或常用帳號，或手動輸入銀行代碼和帳號 → 確認 → 模擬簡訊 OTP → 交易結果
  - 同行轉帳會即時入帳到對方帳戶，並自動帶出戶名
  - 限額：非約定帳戶單筆 5 萬、每日 10 萬、每月 20 萬；約定帳戶單筆 200 萬、每日 300 萬
- **明細**：帳戶收支明細（可篩選存入或支出），以及轉帳紀錄（含成功、審核中、失敗、取消等狀態和原因）
- **常用帳號**：新增或刪除常用帳號。約定帳號只能臨櫃設定，App 上不能新增或刪除
- **可疑對話檢查**（`/share`）：客戶可以貼上文字、上傳 LINE 匯出的聊天記錄（.txt）或最多 3 張截圖，由 AI 判斷是否為詐騙
  - 從首頁「對話檢查」進入：轉帳前先檢查。之後若轉帳給對話中的帳戶，金流評分會 +40
  - 轉帳被暫停時，結果頁和首頁會出現「有人叫您轉這筆錢嗎？」：分析結果會附到後台案件。判定可疑時，客戶可以直接取消這筆轉帳

## 銀行審核後台（`/admin`）

- **審核佇列**：被暫停（`held`）的轉帳會進到這裡，每 5 秒自動更新。上方顯示待審核、今日成功、今日拒絕、累計確認詐騙的件數與金額
- **客戶分享的對話**：案件頁顯示 AI 分析結果，包含風險等級、詐騙類型、符合的手法卡、可疑語句（標示是否已核對原文）、對話中的帳號是否就是本筆收款帳號、建議向客戶確認的事項，以及原始對話。佇列中也會顯示每個案件的對話分析結果
- **案件詳情**：交易內容、系統自動整理的風險訊號（首次轉帳對象、金額是平常的幾倍、高齡客戶、警示帳戶、有其他客戶也轉到同一個帳戶等）、每項檢查的結果、客戶近期交易
- **審核決定**：
  - **放行**：立即扣款（會再檢查一次餘額）
  - **拒絕**：不扣款
  - **確認詐騙**：不扣款，並把收款帳戶加入警示名單，之後所有客戶都無法轉入
- **警示帳戶**：可以查看、新增、移除。有 3 筆預設資料，模擬 165 或其他銀行的通報
- **詐騙知識庫**（`/admin/knowledge`）：每天自動同步 165 新資料，由 AI 整理成待審核的手法卡，專員按「上架」後才會用在判斷；也可以手動貼上新聞或案例匯入（詳見下方「知識庫自動更新」）
- **系統自動阻擋**：轉入警示帳戶的嘗試一律留下紀錄，顯示在後台

客戶端看到的結果：轉帳被暫停時，結果頁會顯示「交易審核中」，首頁也會有提示，轉帳紀錄裡的狀態會在審核後更新。

### Demo 流程

1. 用 `mei` 登入 App，輸入新帳號轉 NT$30,000 → OTP 頁出現提醒，驗證後交易被暫停（60 分：首次轉帳 +25、金額是平常 6 倍 +25、高齡 +10）
2. 結果頁點「有人叫您轉這筆錢嗎？」→ 貼上 `fixtures/scam-conversations.ts` 中的假投資對話（把帳號改成剛才轉入的帳號）→ AI 判定高風險，且對話中的帳號與收款帳號相同
3. 到後台 `/admin`，案件頁可以看到對話分析的證據 → 確認詐騙
4. 用 `ming` 登入，轉帳到同一個帳號 → 直接被擋下（警示帳戶）

#### 截圖版 Demo（假檢警）

用下面這張測試截圖示範「上傳截圖」的流程。這張圖是程式產生的，人名和帳號都是虛構的。

<img src="docs/images/demo-chat-police.png" alt="假檢警詐騙對話截圖（測試用）" width="360">

1. 用 `mei` 登入，轉帳 NT$40,000 到銀行代碼 `812`、帳號 `44556677889900` → 交易被暫停
2. 結果頁點「有人叫您轉這筆錢嗎？」→ 切到「截圖」→ 上傳 `docs/images/demo-chat-police.png`
3. 預期結果：AI 會先把截圖轉成文字，再判定為**高風險・假檢警**，並指出對話中的帳號就是這筆轉帳的收款帳號。實測約 18 秒

## 架構

```
src/server/
  db.ts               SQLite 連線、資料表、交易包裝
  seed.ts             4 位客戶與 6 個月的交易紀錄
  auth.ts             登入與 session（cookie）
  queries.ts          查詢函式
  transfer/
    engine.ts         轉帳流程：建立 → OTP → 檢查 → 扣款、暫停或拒絕
    guards.ts         各項檢查（guard）與註冊表 GUARDS
    types.ts          Decision、TransferContext、TransferGuard
  admin.ts            後台：案件查詢、審核（放行／拒絕／確認詐騙）、警示帳戶
  staff-auth.ts       後台人員登入（和客戶 session 分開）
src/app/
  (mobile)/           客戶端 App（手機外框）
    login/            登入頁
    (app)/            首頁、轉帳、明細、常用帳號
  admin/              銀行後台（桌機版面）
    login/
    (console)/        審核佇列、案件詳情、警示帳戶、詐騙知識庫
  fraud/txn-risk.ts   金流評分器：以客戶自己的歷史為基準的可解釋風險分數
  ai/model.ts         LLM 供應商切換（OpenAI ↔ AWS Bedrock，只看環境變數）
  fraud/
    analyze.ts        對話判斷器：檢索手法卡 → LLM 結構化判斷 → 驗證引用與帳號；無金鑰時用規則式備援
    knowledge.ts      手法知識庫：讀取手法卡、中文雙字詞 TF-IDF 檢索
    intel.ts          知識庫自動更新：下載 165 公開資料 → AI 整理成待審核手法卡（含重複判斷）
    chat-store.ts     對話分析的存檔與查詢（客戶端、後台、金流評分共用）
    patterns-seed.ts  初始手法卡（19 種詐騙手法＋6 種容易誤判的正常情境）
fixtures/
  scam-conversations.ts   30 段標註好的詐騙與正常對話
scripts/
  eval-chat.mts           對話判斷器的測試（攔截率、誤判率）
  eval-txn.mts            金流評分器的測試（歷史回測＋詐騙／正常情境）
  test-transfer.mts       轉帳流程整合測試
eval/results/             每次測試的完整結果（JSON）
archive/                  舊版 demo 的備份
```

### 轉帳檢查（攔截功能接在這裡）

每筆轉帳會檢查兩次：按下「下一步」時，以及輸入 OTP 後、實際扣款前。兩次都會依序跑過 `GUARDS` 裡的每一項檢查。目前有這些檢查：格式、收款帳戶是否存在、**警示帳戶**（阻擋）、餘額、限額、**金流風險評分**（見下方「防詐模型」）。

每項檢查回傳一個決策：

| 決策 | 結果 |
|---|---|
| `allow` | 放行並扣款 |
| `challenge` | 需要額外確認（目前先當作 `hold` 處理，之後接 AI 關懷提問） |
| `hold` | 交易狀態變成 `held`，不扣款，等銀行人工審核（審核通過後呼叫 `settle()` 扣款） |
| `block` | 拒絕交易 |

多項檢查的結果不同時，以最嚴格的為準：`block` > `hold` > `challenge` > `allow`。每項檢查的結果都會存在 `transfers.guard_results`，方便之後做後台與稽核。

**新增一項攔截檢查**（例如防詐）：

```ts
// src/server/transfer/guards.ts
export const fraudGuard: TransferGuard = {
  name: "fraud",
  stages: ["confirm"],
  async check(ctx) {
    // ctx 裡有 user、from、draft、payee、designated、usage 可以用
    return { guard: "fraud", decision: "hold", reason: "…", detail: { score: 80 } };
  },
};
export const GUARDS = [validationGuard, recipientGuard, balanceGuard, limitGuard, fraudGuard];
```

## 防詐模型

### 金流評分器（`src/server/fraud/txn-risk.ts`）

以「這位客戶自己的歷史」為基準，每個因素各自加減分（0–100 分），後台案件頁會列出明細：

| 因素 | 分數 |
|---|---|
| 首次轉帳給這個帳戶（非約定） | +25 |
| 金額是過去 180 天「平常大額轉帳」的 3／5／10 倍（基準取 P90，即 90% 的轉帳都不超過的金額，避免一筆特例大額拉高基準；基準至少 NT$3,000） | +15／+25／+30 |
| 沒有任何轉帳紀錄可比對 | +15 |
| 轉出餘額的 50%／80% 以上 | +10／+20 |
| 收款人是 24 小時內才新增的常用帳號 | +10 |
| 24 小時內已轉給 1／2 個以上新帳戶 | +5／+15 |
| 深夜（0–6 點） | +10 |
| 65 歲以上轉給新對象 | +10 |
| 附言含「投資、保證金、解凍、監管…」 | +20 |
| 30 天內有 1／2 位以上其他客戶也轉入此帳戶（疑似人頭帳戶） | +10／+20 |
| 客戶分享的對話被判為高／中風險，且提到這個帳戶 | +40／+15 |
| 約定轉入帳戶 | −15 |

- **低風險（< 35）**：放行
- **中風險（35–59）**：OTP 頁提醒客戶，放行後列入後台「中風險觀察名單」
- **高風險（≥ 60）**：OTP 驗證後暫停，交人工審核。金額低於 NT$5,000 最多只到中風險

權重與門檻都在 `RISK_CONFIG`，調整後用 `npm run eval:txn` 驗證。

### 對話判斷器（`src/server/fraud/analyze.ts`）

輸入客戶分享的對話（文字或截圖）和這次轉帳的資訊。截圖會先由 LLM 轉成文字，再和貼上的文字走同一套流程。LINE 匯出的長記錄只保留最後 8,000 字。輸出：

- `riskLevel`（high / medium / low）與 `riskScore`：只依對話內容本身判斷
- `scamType`、`matchedPatterns`：符合哪一種手法、哪幾張手法卡
- `redFlags`：可疑語句（逐字引用原文，程式會檢查是否真的出現在原文）
- `accounts` 與 `accountCheck`：對話中要求轉入的帳號，以及它是不是這次的收款帳號
- `verifyNotes`：對話和轉帳不一致等需要向客戶確認的事項（不影響風險等級，交給之後的合併判斷）
- `summary`（給審核員）、`customerAdvice`（給客戶）

判斷前會先從知識庫檢索最相似的 5 張詐騙手法卡和 2 張「正常情境」卡一起給 LLM，正常情境卡是用來降低誤判的反例。

### 小燈關懷提問（`src/server/fraud/care.ts`）

金流評分為中、高風險時，驗證碼頁會出現 3–4 個問題，客戶全部回答才能送出。題目依風險因素挑選，回答換算成金流評分的因素：

| 題目 | 加分的回答 |
|---|---|
| 這筆錢主要是做什麼用？ | 投資理財 +20、對方說要繳保證金／手續費／解凍 +40 |
| 有人在電話、LINE 或網路上教您怎麼操作嗎？ | 有 +35 |
| 對方有要求您不要告訴家人或銀行人員嗎？ | 有 +35 |
| 您和收款人見過面嗎？（首次轉帳的對象） | 只在網路上聯絡 +25、不認識 +30、見過面 −10 |

例如中風險（35 分）的轉帳，客戶回答「有人在教我操作」就會升級為高風險而暫停，結果頁說明「依您剛才的回答…」。回答只能讓風險升高、不能降級（詐騙集團常會教被害人怎麼回答）。題目和配分固定、不靠 LLM，反應快也可預期。

### 小燈綜合判斷（`src/server/fraud/assess.ts`）

案件頁最上方，LLM 把金流評分、關懷提問的回答、客戶分享的對話、警示名單與客戶背景整理成給專員的建議：建議（確認詐騙／拒絕／先致電客戶／放行）、把握度、支持詐騙與支持正常的證據（標示來源）、資料之間的矛盾，以及致電客戶時可以問的問題。

- **安全規則**：模型的建議不能比規則寬鬆。警示帳戶或「對話高風險且帳號吻合」至少為確認詐騙；兩項以上明確訊號（有人指導、要求保密、繳保證金…）至少為拒絕；一項就不可放行。被調整時會顯示原因
- 依輸入內容的雜湊存檔，資料沒變不重算；客戶之後又分享對話就自動重新判斷。模型無法使用時以規則產生
- 只是建議，決定仍由專員做

### 知識庫自動更新（`src/server/fraud/intel.ts`）

詐騙手法一直在變，所以知識庫會持續吸收 165 的新資料：

1. **下載**：每天一次（`src/instrumentation.ts`，正式環境啟動 2 分鐘後先跑一次，之後每 24 小時）下載政府資料開放平臺的 [165 反詐騙諮詢專線－詐騙闢謠專區](https://data.gov.tw/dataset/38262)（內政部警政署，CSV，免授權碼）。新項目存進 `intel_items`，用「標題＋發佈時間」去重
2. **整理**：每次最多處理 10 則（由新到舊），LLM 先判斷「是不是詐騙手法」，再和最相似的既有手法卡、待審核卡比對「是不是新手法」。新手法才產生手法卡草稿（`status = pending`），並附上判斷理由與原始來源
3. **審核**：專員在後台「詐騙知識庫」按「上架」後才會進入檢索；也可以「退回」或停用使用中的卡片。AI 整理錯誤不會直接影響判斷
4. **手動匯入**：專員可以貼上 165 新聞稿、媒體報導或客戶回報的案例，走同一套流程

本機開發預設不跑排程；設定 `INTEL_SYNC=1` 可開啟，正式環境設 `INTEL_SYNC=0` 可關閉。後台的「立即同步 165」按鈕每次整理 3 則（約 30 秒）。

### 切換到 AWS Bedrock

在 `.env.local` 設定 `LLM_PROVIDER=bedrock`、`BEDROCK_MODEL` 和 AWS 認證即可，程式不用改（見 `.env.example`）。

### 測試

```bash
npm run eval:chat                 # 使用 .env.local 設定的 LLM
npm run eval:chat -- --no-kb      # 不使用知識庫（對照組）
npm run eval:chat -- --heuristic  # 只用規則式判斷（對照組）
npm run eval:chat -- --only=inv-01,norm-07
npm run eval:txn                  # 金流評分器
npm run test:transfer             # 轉帳流程整合測試
```

## 部署到 AWS（比賽環境）

比賽提供的 AWS 環境在 2026/12/4 21:00 會整個刪除，程式碼以 GitHub 為準。

### 架構

```
瀏覽器 ──HTTP 80（網站密碼）──► EC2 t3.small（Amazon Linux 2023，Node 24，Next.js）
                                  │  SQLite：/var/lib/anxin/bank.db
                                  │  IAM 角色 anxin-bank-ec2（不需要放任何金鑰）
                                  ├──► Bedrock（Claude Sonnet 5.5）
                                  └──◄ S3（部署用的程式碼包）
本機 ──scripts/aws/deploy.sh──► S3 上傳 ＋ SSM 指令請主機重新 build
```

### 第一次設定

1. 安裝 AWS CLI：`brew install awscli`
2. 到 Workshop Studio 的活動頁面取得臨時金鑰（Get AWS CLI credentials），存成 `hackathon` profile：
   ```bash
   aws configure set aws_access_key_id <Access Key ID> --profile hackathon
   aws configure set aws_secret_access_key <Secret Access Key> --profile hackathon
   aws configure set aws_session_token <Session Token> --profile hackathon
   aws configure set region us-east-1 --profile hackathon
   ```
   臨時金鑰幾個小時後會過期，過期了就重新取得並再設定一次。
3. 建立資源並啟動主機（只需要做一次）：
   ```bash
   SITE_PASSWORD=<給隊友的密碼> scripts/aws/setup.sh
   ```

### 更新程式

```bash
scripts/aws/deploy.sh     # 打包目前的程式碼（含尚未 commit 的修改）→ 主機重新 build 並重啟，約 3 分鐘
```

### 本機改用 Bedrock

在 `.env.local` 設定 `LLM_PROVIDER=bedrock`、`BEDROCK_MODEL=us.anthropic.claude-sonnet-5-5`、`AWS_PROFILE=hackathon`。

### 模型比較（30 段標註對話，使用知識庫）

| 模型 | 詐騙達到標註等級 | 正常誤判為中／高風險 | 類型正確 | 平均耗時 |
|---|---|---|---|---|
| **Bedrock Claude Sonnet 5.5**（目前使用） | 100% | **0%** | 94% | **7.2 秒** |
| Bedrock Claude Haiku 5.5 | 100% | 8%（1 段誤判為高風險） | 94% | 6.2 秒 |
| OpenAI gpt-5-mini | 100% | 8–17% | 94–100% | 10.5 秒 |
