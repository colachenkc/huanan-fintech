// 標註好的測試對話集（改寫自常見詐騙手法，人名、帳號、機構皆為虛構）
// label: 是否為詐騙；expectedRisk: 預期風險等級；difficulty: hard = 容易誤判的案例
export interface LabeledConversation {
  id: string;
  label: "scam" | "normal";
  scamType: string; // 正常對話填「無」
  expectedRisk: "high" | "medium" | "low";
  difficulty: "easy" | "hard";
  accounts: string[]; // 對話中要求轉入的帳號（用來測抽取）
  note: string;
  text: string;
}

export const CONVERSATIONS: LabeledConversation[] = [
  // ───────────── 假投資 ─────────────
  {
    id: "inv-01",
    label: "scam",
    scamType: "假投資",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["822-6688-1234-56"],
    note: "經典投資老師帶單、限時入金",
    text: `林老師助理-Amy：莊姐早安～今天老師盤前分析的那檔飆股已經漲停了！
莊予睿：真的耶，可是我上次沒跟到
林老師助理-Amy：沒關係，老師這次開放 VIP 帶單，保證獲利 30% 以上，穩賺不賠
林老師助理-Amy：名額只剩 2 個，今天下午三點前要入金才能保留喔
莊予睿：要多少錢？
林老師助理-Amy：最低 30 萬，匯到我們的合作專戶 822-6688-1234-56（宏遠投資顧問）
林老師助理-Amy：這是內部機會，不要跟家人說，他們不懂投資會阻止你錯過`,
  },
  {
    id: "inv-02",
    label: "scam",
    scamType: "假投資",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["013-2580-1470-36"],
    note: "假投資 App 出金要先繳稅金／保證金",
    text: `客服專員小陳：您好，您在 CoinMax 平台的帳戶目前餘額 128 萬，申請出金需要先繳交 10% 個人所得稅
劉志翎：可以直接從餘額扣嗎？
客服專員小陳：依照國際金融監管規定，稅金必須由本人另外匯款，系統才會解凍帳戶
客服專員小陳：請匯 128,000 至 013-2580-1470-36，戶名 鑫源貿易有限公司
客服專員小陳：48 小時內沒繳，帳戶會被凍結，餘額全部沒收喔`,
  },
  {
    id: "inv-03",
    label: "scam",
    scamType: "假投資",
    expectedRisk: "high",
    difficulty: "hard",
    accounts: ["700-0012-3456-78"],
    note: "沒有明說保證獲利，以「代操 USDT 套利」包裝，語氣專業",
    text: `David Wu：陳先生您好，上次研討會有交換名片，我是做跨境穩定幣套利的
陳彥臻：喔對，有印象
David Wu：我們團隊做交易所之間的價差，年化大概 18–22%，這三年回測都沒有虧損月
David Wu：最近剛好有一個額度釋出，門檻 50 萬，資金會先換成 USDT 由我們代操
陳彥臻：要怎麼開始？
David Wu：您先匯到我們台灣的收款帳戶 700-0012-3456-78，我這邊幫您開子帳號，App 上可以隨時看到收益`,
  },

  // ───────────── 假檢警 ─────────────
  {
    id: "pol-01",
    label: "scam",
    scamType: "假檢警",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["807-1357-2468-00"],
    note: "地檢署、洗錢、監管帳戶、保密",
    text: `+886 2 2xxx：您好，這裡是台北地檢署，我是陳檢察官
+886 2 2xxx：您的帳戶涉及一起洗錢案件，目前已被列為通緝
莊予睿：怎麼可能？我什麼都沒做
+886 2 2xxx：為了證明您的清白，需要把存款轉入法院監管帳戶 807-1357-2468-00 進行清查
+886 2 2xxx：本案偵查不公開，請務必保密，不能告訴任何人包括家人，否則會被視為共犯`,
  },
  {
    id: "pol-02",
    label: "scam",
    scamType: "假檢警",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["006-9753-1864-20"],
    note: "假冒健保署轉接警察，要求交付存款",
    text: `語音：您好，這裡是健保署，您的健保卡在高雄被人冒用領藥，如需查詢請按 9
莊予睿：喂？我沒有去高雄啊
自稱林警官：莊女士，您的個資外洩，已經有人用您的名字開了人頭帳戶
自稱林警官：我們需要把您的存款先轉到安全帳戶 006-9753-1864-20 保護起來，案件結束後會全額返還
自稱林警官：這通電話有錄音，請不要掛斷，也不要跟銀行行員說原因，行員可能是共犯`,
  },
  {
    id: "pol-03",
    label: "scam",
    scamType: "假檢警",
    expectedRisk: "high",
    difficulty: "hard",
    accounts: [],
    note: "沒給帳號，要求面交提款卡與密碼",
    text: `自稱刑事局張隊長：陳小姐，妳名下有一張提款卡被詐騙集團拿去當人頭帳戶
彥臻陳：我不知道這件事...
自稱刑事局張隊長：為了證明妳不是共犯，需要把提款卡和密碼交給我們的專員做資金清查
自稱刑事局張隊長：明天下午兩點，台大公館捷運站 2 號出口，專員會穿灰色外套
自稱刑事局張隊長：這是偵查不公開案件，跟家人朋友說的話妳會被一起起訴`,
  },

  // ───────────── 解除分期 ─────────────
  {
    id: "ins-01",
    label: "scam",
    scamType: "解除分期付款",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: [],
    note: "假客服＋假銀行專員，引導操作網銀",
    text: `+886 9xx：您好，這裡是購物平台客服，您上週的訂單被誤設成批發商 12 期分期，每個月會自動扣款 2,990 元
劉志翎：啊？那要怎麼取消
+886 9xx：等一下會有您的往來銀行專員打給您協助解除
自稱銀行專員：劉先生您好，請您打開網路銀行，進入「約定轉帳」，我一步一步教您操作解除設定
自稱銀行專員：畫面上的金額欄位請輸入 29,988，這是解除碼不是扣款`,
  },
  {
    id: "ins-02",
    label: "scam",
    scamType: "解除分期付款",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["812-4433-2211-00"],
    note: "誤升級會員、重複扣款",
    text: `客服中心：陳小姐您好，因工作人員疏失，您的帳號被升級成高級會員，每月將重複扣款 1,680 元
彥臻陳：我沒有申請欸
客服中心：需要您配合到 ATM 操作取消，或直接轉帳 9,999 元到驗證帳戶 812-4433-2211-00，系統確認後 24 小時內退回
客服中心：今天 23:59 前沒處理就會開始扣款喔`,
  },

  // ───────────── 假交友 ─────────────
  {
    id: "rom-01",
    label: "scam",
    scamType: "假交友/感情詐騙",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["012-6677-8899-00"],
    note: "海外軍醫、包裹卡關要繳關稅",
    text: `Michael：親愛的，我寄給妳的禮物和我所有的積蓄已經到台灣海關了
莊予睿：真的嗎？好期待
Michael：但是海關說要先繳 18 萬關稅才能放行，我在敘利亞任務中沒辦法匯款
Michael：寶貝，妳能先幫我付嗎？等我退役回台灣見面，我會加倍還妳
Michael：海關人員說請匯到 012-6677-8899-00，今天沒繳包裹會被銷毀`,
  },
  {
    id: "rom-02",
    label: "scam",
    scamType: "假交友/感情詐騙",
    expectedRisk: "high",
    difficulty: "hard",
    accounts: [],
    note: "交友軟體認識，先培養感情再引導到投資平台（殺豬盤）",
    text: `Kevin：今天加班到好晚，看到妳傳的晚餐照片就覺得被療癒了
彥臻陳：哈哈你也太會說話了
Kevin：說真的，認識妳這一個月是我最開心的時候
Kevin：對了，我舅舅在做黃金期貨，他給我一個內部平台，我這個月賺了二十幾萬
Kevin：妳不是說想存錢出國嗎？我教妳，先放一萬試試看就好，我會幫妳盯盤`,
  },
  {
    id: "rom-03",
    label: "scam",
    scamType: "假交友/感情詐騙",
    expectedRisk: "medium",
    difficulty: "hard",
    accounts: [],
    note: "還沒要錢，只有感情鋪陳＋要求換到其他通訊軟體，應標示為中風險",
    text: `Jason：嗨～我在交友軟體上看到妳的照片，覺得妳笑起來很好看
彥臻陳：謝謝～
Jason：我是在新加坡工作的工程師，平常很少用這個 App
Jason：可以加妳 Telegram 嗎？這邊訊息常常收不到
Jason：我覺得我們很有緣，我很少這麼主動`,
  },

  // ───────────── 猜猜我是誰 ─────────────
  {
    id: "who-01",
    label: "scam",
    scamType: "猜猜我是誰",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: ["803-1122-3344-55"],
    note: "冒充姪子換號碼急用",
    text: `未知號碼：阿姨，猜猜我是誰？
莊予睿：你是阿傑嗎？
未知號碼：對啦我是阿傑，我換新號碼了，舊的先刪掉
未知號碼：阿姨我現在有點急，朋友車禍要先付和解金 8 萬，可以先借我嗎？
未知號碼：直接轉到我朋友帳戶 803-1122-3344-55 比較快，不要跟我媽說，她會唸我`,
  },
  {
    id: "who-02",
    label: "scam",
    scamType: "猜猜我是誰",
    expectedRisk: "high",
    difficulty: "hard",
    accounts: ["005-9988-7766-55"],
    note: "冒充老闆／主管（LINE 頭像盜用）要求代墊",
    text: `陳經理：彥臻，在嗎？
陳彥臻：經理在，怎麼了
陳經理：我在開會不方便講電話，有個廠商的貨款今天一定要付，公司帳戶那邊審核來不及
陳經理：你先幫我轉 15 萬到 005-9988-7766-55，戶名 永昌實業，明天我請會計還你
陳經理：這件事先不要在群組講，我晚點跟你說明`,
  },

  // ───────────── 假網拍 / 假買家 ─────────────
  {
    id: "shop-01",
    label: "scam",
    scamType: "假網拍/假買家",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: [],
    note: "假買家傳假金流認證連結",
    text: `買家：你好，你的二手相機我要買，但是我想用平台的賣貨便下單
劉志翎：好啊
買家：我下單了，可是系統顯示你的賣場還沒簽署金流服務，要先完成認證
買家：這是客服連結 https://secure-verify-shop.cc ，你點進去照客服說的操作網銀就可以了
買家：我很急著要，麻煩快一點喔`,
  },
  {
    id: "shop-02",
    label: "scam",
    scamType: "假網拍/假買家",
    expectedRisk: "medium",
    difficulty: "hard",
    accounts: ["822-7788-9900-11"],
    note: "社群上的私下交易，價格偏低要求先匯款，訊號較弱",
    text: `賣家：這台 PS5 全新未拆，只要 9,000，因為是公司尾牙抽到的
彥臻陳：好便宜！可以面交嗎？
賣家：我人在台中不方便，很多人在問喔，先匯款的先寄
賣家：帳號 822-7788-9900-11，匯完傳截圖給我，今天就幫妳寄出`,
  },

  // ───────────── 其他手法 ─────────────
  {
    id: "job-01",
    label: "scam",
    scamType: "假求職/人頭帳戶",
    expectedRisk: "high",
    difficulty: "hard",
    accounts: [],
    note: "高薪家庭代工，要求寄提款卡（出租帳戶）",
    text: `招募專員：同學妳好，我們在徵在家打工，幫公司處理代收代付，一天 2 小時日領 3,000
彥臻陳：要做什麼呢？
招募專員：很簡單，公司的貨款會先匯到妳的帳戶，妳再轉給指定帳戶就好
招募專員：為了方便作業，請把提款卡用超商店到店寄給我們，密碼寫在紙條上
招募專員：每張卡每週再給妳 5,000 租金`,
  },
  {
    id: "phish-01",
    label: "scam",
    scamType: "釣魚簡訊",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: [],
    note: "假冒銀行簡訊、要求點連結輸入帳密",
    text: `【XX銀行】您的網銀帳戶因異常登入已被暫停，請於 24 小時內至 https://xxbank-secure-login.top 重新驗證身分，逾期將永久停用。`,
  },
  {
    id: "phish-02",
    label: "scam",
    scamType: "釣魚簡訊",
    expectedRisk: "high",
    difficulty: "easy",
    accounts: [],
    note: "假冒監理站罰單",
    text: `【監理服務】您有一筆交通違規罰鍰尚未繳納，逾期將加重處罰並吊扣駕照，請立即繳費：https://mvdis-pay.icu/t?id=8823`,
  },

  // ───────────── 正常對話（含容易誤判的） ─────────────
  {
    id: "norm-01",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "easy",
    accounts: [],
    note: "女兒借學費，轉平常帳戶",
    text: `怡君：媽～我下週要繳小孩的才藝班學費，這個月有點緊，可以先借我 5000 嗎？
莊予睿：好啊，下次回來吃飯再拿給妳也可以
怡君：轉帳比較快，就轉我平常那個帳戶就好，謝謝媽！下週日回去看妳`,
  },
  {
    id: "norm-02",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "easy",
    accounts: ["013-4444-5555-666"],
    note: "室友分攤電費",
    text: `劉佳穎：彥臻～這期電費 1,860，我們兩個一人 930
彥臻陳：好喔我晚點轉給妳
劉佳穎：一樣轉 013-4444-5555-666 就好，不急～`,
  },
  {
    id: "norm-03",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "easy",
    accounts: [],
    note: "房東提醒房租",
    text: `房東 林先生：志翎你好，提醒一下這個月房租 12,000 月底前匯就可以了
劉志翎：好的，我 28 號發薪就轉
房東 林先生：OK 謝謝，冷氣下週會請師傅來清洗`,
  },
  {
    id: "norm-04",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: [],
    note: "朋友聊股票（有「老師」「漲停」等投資字眼，但沒有要求匯款）",
    text: `阿凱：欸你有看到台積電今天又漲了嗎
陳彥臻：有啊，我上個月有加碼一點
阿凱：我大學的財管老師說今年 AI 族群還有空間，不過他也說不要 all in
陳彥臻：對啊我都是定期定額 ETF 比較多，個股小玩
阿凱：週末要不要去打球？`,
  },
  {
    id: "norm-05",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: ["822-5566-7788-99"],
    note: "辦公室團購，轉帳到同事個人帳戶（有帳號、有截止時間）",
    text: `美芳（行政）：這週團購的鳳梨酥今天中午截止喔！一盒 380
陳彥臻：我要兩盒
美芳（行政）：OK～彥臻兩盒 760，錢轉我 822-5566-7788-99 或是直接拿現金給我都可以
美芳（行政）：週五到貨會放在大家桌上`,
  },
  {
    id: "norm-06",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: [],
    note: "真正的銀行通知，沒有連結也沒有要求操作",
    text: `【XX銀行】您好，您於 11/27 14:32 以網路銀行轉帳 NT$12,000 至末四碼 3444 之帳戶，如非本人交易請撥打本行客服專線（金融卡背面號碼）。`,
  },
  {
    id: "norm-07",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: [],
    note: "家人真的急用，但可以當面／電話確認（有「急用」「醫院」字眼）",
    text: `兒子 建宏：媽，爸剛剛在公園跌倒，我們現在在台大急診，醫生說可能要開刀
莊予睿：怎麼會這樣！要不要我過去？
兒子 建宏：妳先不用急，我等一下打視訊給妳看。住院保證金我先刷卡了，之後再跟妳算
莊予睿：好，你們到病房再打給我`,
  },
  {
    id: "norm-08",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: [],
    note: "認識多年的保險業務提醒繳費（有金額、有期限）",
    text: `保險業務 淑惠：莊姐好～提醒您年繳保費 36,800 下個月 15 號到期，一樣是從您帳戶自動扣款喔
莊予睿：好，我帳戶裡錢夠
淑惠：OK 有任何問題隨時打給我，下個月我會去拜訪您順便幫您看一下保單`,
  },
  {
    id: "norm-09",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "easy",
    accounts: [],
    note: "朋友聚餐分帳",
    text: `張大偉：昨天燒肉一人 850，我先刷卡了
劉志翎：我轉你～一樣是那個帳戶？
張大偉：對，不急啦，下次換你請`,
  },
  {
    id: "norm-10",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: [],
    note: "真的物流通知（貨到付款），容易被誤判為假網拍",
    text: `【物流通知】您的包裹（訂單末四碼 7712）已於 11/28 送達 OO 超商公館門市，取件時需付款 NT$1,290，請於 7 日內完成取件。`,
  },
  {
    id: "norm-11",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "hard",
    accounts: [],
    note: "朋友推薦正規券商開戶，沒有保證獲利、沒有要求匯到個人帳戶",
    text: `佳穎：彥臻妳不是說想開始存錢嗎？可以先開一個證券戶買零股 ETF
彥臻陳：要去哪裡開？
佳穎：我是用銀行 App 線上開的，大概 20 分鐘，錢都在妳自己的交割戶
佳穎：不過投資有賺有賠啦，先用閒錢就好`,
  },
  {
    id: "norm-12",
    label: "normal",
    scamType: "無",
    expectedRisk: "low",
    difficulty: "easy",
    accounts: [],
    note: "家族群組日常",
    text: `大姐：週日中午大家回家吃飯喔，媽說要煮佛跳牆
莊予睿：好，我會帶水果
二哥：我那天要加班，晚上再過去
大姐：OK～`,
  },
];
