// Demo 資料：4 位不同族群的客戶，各有約 6 個月的交易紀錄（人名、帳號皆為虛構）
import type { DatabaseSync } from "node:sqlite";

interface Persona {
  id: string;
  username: string;
  name: string;
  age: number;
  phone: string;
  persona: string;
  account: string;
  type: string;
  finalBalance: number;
  payees: { bank: string; account: string; name: string; nickname?: string; designated: boolean }[];
  monthly: (m: number, rnd: () => number) => Ev[]; // m = 幾個月前
}

interface Ev {
  day: number; // 當月第幾天
  dir: "debit" | "credit";
  amount: number;
  category: "transfer" | "salary" | "bill" | "atm" | "interest";
  bank?: string;
  account?: string;
  name: string;
  memo?: string;
}

export const DEMO_PASSWORD = "demo1234";

const PERSONAS: Persona[] = [
  {
    id: "u1",
    username: "mei",
    name: "莊予睿",
    age: 68,
    phone: "0912-345-678",
    persona: "退休長輩，固定領退休金，平常只繳費和轉給女兒",
    account: "99810234567801",
    type: "活期儲蓄存款",
    finalBalance: 1_250_000,
    payees: [
      { bank: "012", account: "51234567890123", name: "王怡君", nickname: "女兒", designated: true },
      { bank: "700", account: "00012340999021", name: "松園社區管委會", nickname: "管理費", designated: true },
    ],
    monthly: (m, r) => [
      { day: 5, dir: "credit", amount: 28_500, category: "salary", bank: "004", name: "勞動部勞工保險局", memo: "老年年金" },
      { day: 8, dir: "debit", amount: 2_400, category: "transfer", bank: "700", account: "00012340999021", name: "松園社區管委會", memo: "管理費" },
      { day: 12, dir: "debit", amount: 1_500 + Math.round(r() * 900), category: "bill", name: "台灣電力公司", memo: "電費代扣" },
      { day: 15, dir: "debit", amount: 5_000, category: "transfer", bank: "012", account: "51234567890123", name: "王怡君", memo: "孫子零用錢" },
      ...(m % 2 === 0 ? [{ day: 20, dir: "debit" as const, amount: 3_000 + Math.round(r() * 2) * 1_000, category: "atm" as const, name: "ATM 提款" }] : []),
    ],
  },
  {
    id: "u2",
    username: "ming",
    name: "劉志翎",
    age: 24,
    phone: "0922-111-222",
    persona: "社會新鮮人，月薪 3.8 萬，租屋",
    account: "99820876543210",
    type: "數位存款帳戶",
    finalBalance: 86_000,
    payees: [
      { bank: "822", account: "22223333444401", name: "林建國", nickname: "房東", designated: true },
      { bank: "013", account: "77778888999901", name: "張大偉", nickname: "大偉", designated: false },
      { bank: "998", account: "99840111222333", name: "彥臻陳", nickname: "表妹", designated: false },
    ],
    monthly: (_m, r) => [
      { day: 5, dir: "credit", amount: 38_000, category: "salary", bank: "808", name: "宏碩科技股份有限公司", memo: "薪資" },
      { day: 6, dir: "debit", amount: 12_000, category: "transfer", bank: "822", account: "22223333444401", name: "林建國", memo: "房租" },
      { day: 10, dir: "debit", amount: 599, category: "bill", name: "電信費代扣" },
      { day: 14, dir: "debit", amount: 400 + Math.round(r() * 12) * 50, category: "transfer", bank: "013", account: "77778888999901", name: "張大偉", memo: "聚餐" },
      { day: 22, dir: "debit", amount: 2_000, category: "atm", name: "ATM 提款" },
    ],
  },
  {
    id: "u3",
    username: "hao",
    name: "陳彥臻",
    age: 45,
    phone: "0933-456-789",
    persona: "科技業主管，收入高，常有大額轉帳（投資、家用）",
    account: "99830246813579",
    type: "活期存款",
    finalBalance: 3_200_000,
    payees: [
      { bank: "806", account: "96012345678000", name: "陳彥臻證券交割戶", nickname: "交割戶", designated: true },
      { bank: "006", account: "88889999111101", name: "李淑芬", nickname: "老婆", designated: true },
    ],
    monthly: (m, r) => [
      { day: 5, dir: "credit", amount: 135_000, category: "salary", bank: "007", name: "聯晶半導體股份有限公司", memo: "薪資" },
      { day: 7, dir: "debit", amount: 30_000, category: "transfer", bank: "006", account: "88889999111101", name: "李淑芬", memo: "家用" },
      { day: 9 + Math.round(r() * 10), dir: "debit", amount: 100_000 + Math.round(r() * 15) * 10_000, category: "transfer", bank: "806", account: "96012345678000", name: "陳彥臻證券交割戶", memo: "交割" },
      { day: 25, dir: "debit", amount: 8_000 + Math.round(r() * 4_000), category: "bill", name: "信用卡費代扣" },
      ...(m === 4 ? [{ day: 16, dir: "debit" as const, amount: 280_000, category: "transfer" as const, bank: "803", account: "45678901234501", name: "大安裝潢工程行", memo: "裝潢尾款" }] : []),
    ],
  },
  {
    id: "u4",
    username: "ting",
    name: "彥臻陳",
    age: 20,
    phone: "0955-777-888",
    persona: "大學生，靠打工和家裡生活費，只有小額交易",
    account: "99840111222333",
    type: "數位存款帳戶",
    finalBalance: 18_000,
    payees: [{ bank: "013", account: "44445555666601", name: "劉佳穎", nickname: "室友", designated: false }],
    monthly: (_m, r) => [
      { day: 1, dir: "credit", amount: 8_000, category: "transfer", bank: "009", account: "33334444555501", name: "黃建民", memo: "生活費" },
      { day: 10, dir: "credit", amount: 9_000 + Math.round(r() * 6) * 500, category: "salary", bank: "812", name: "日日咖啡有限公司", memo: "打工薪資" },
      { day: 12, dir: "debit", amount: 599, category: "bill", name: "電信費代扣" },
      { day: 18, dir: "debit", amount: 300 + Math.round(r() * 10) * 50, category: "transfer", bank: "013", account: "44445555666601", name: "劉佳穎", memo: "電費分攤" },
      { day: 24, dir: "debit", amount: 1_000 * (2 + Math.round(r() * 3)), category: "atm", name: "ATM 提款" },
    ],
  },
];

function mulberry32(seedNum: number) {
  let a = seedNum;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seed(conn: DatabaseSync) {
  const now = new Date();
  const insUser = conn.prepare("INSERT INTO users (id, username, password, name, age, phone, persona) VALUES (?, ?, ?, ?, ?, ?, ?)");
  const insAcc = conn.prepare("INSERT INTO accounts (account_no, user_id, type, balance, opened_at) VALUES (?, ?, ?, ?, ?)");
  const insPayee = conn.prepare(
    "INSERT INTO payees (id, user_id, bank_code, account_no, name, nickname, designated, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const insTx = conn.prepare(
    `INSERT INTO transactions (id, account_no, direction, amount, balance_after, category, counterparty_bank, counterparty_account, counterparty_name, memo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  conn.exec("BEGIN");
  try {
    let txSeq = 0;
    for (const p of PERSONAS) {
      const rnd = mulberry32(p.id.charCodeAt(1) * 7919);
      insUser.run(p.id, p.username, DEMO_PASSWORD, p.name, p.age, p.phone, p.persona);

      // 產生 6 個月事件（只保留「今天以前」的）
      const events: (Ev & { at: Date })[] = [];
      for (let m = 5; m >= 0; m--) {
        for (const ev of p.monthly(m, rnd)) {
          const at = new Date(now.getFullYear(), now.getMonth() - m, ev.day, 9 + Math.floor(rnd() * 11), Math.floor(rnd() * 60));
          if (at < now) events.push({ ...ev, at });
        }
      }
      events.sort((a, b) => a.at.getTime() - b.at.getTime());

      // 從期末餘額倒推期初餘額，讓每筆 balance_after 都對得上
      const net = events.reduce((s, e) => s + (e.dir === "credit" ? e.amount : -e.amount), 0);
      let bal = p.finalBalance - net;
      const opened = new Date(now.getFullYear() - 3, now.getMonth(), 1).toISOString();
      insAcc.run(p.account, p.id, p.type, p.finalBalance, opened);

      for (const e of events) {
        bal += e.dir === "credit" ? e.amount : -e.amount;
        insTx.run(
          `seed_${++txSeq}`,
          p.account,
          e.dir,
          e.amount,
          bal,
          e.category,
          e.bank ?? null,
          e.account ?? null,
          e.name,
          e.memo ?? "",
          e.at.toISOString(),
        );
      }

      p.payees.forEach((y, i) => {
        insPayee.run(`py_${p.id}_${i}`, p.id, y.bank, y.account, y.name, y.nickname ?? null, y.designated ? 1 : 0, opened);
      });
    }
    conn.exec("COMMIT");
  } catch (e) {
    conn.exec("ROLLBACK");
    throw e;
  }
}

export const DEMO_USERS = PERSONAS.map(({ username, name, age, persona }) => ({ username, name, age, persona }));

export const DEMO_STAFF = { username: "staff", name: "李佩珊", title: "數位金融部 交易風控專員" };

/** 銀行後台：審核人員帳號與初始警示帳戶 */
export function seedBackoffice(conn: DatabaseSync) {
  const now = new Date().toISOString();
  conn
    .prepare("INSERT INTO staff (id, username, password, name, title) VALUES (?, ?, ?, ?, ?)")
    .run("st1", DEMO_STAFF.username, DEMO_PASSWORD, DEMO_STAFF.name, DEMO_STAFF.title);
  const ins = conn.prepare(
    "INSERT OR IGNORE INTO watchlist (bank_code, account_no, reason, source, created_by, created_at) VALUES (?, ?, ?, 'seed', NULL, ?)",
  );
  ins.run("807", "13572468000001", "165 通報：假檢警監管帳戶", now);
  ins.run("812", "44332211000099", "165 通報：解除分期詐騙收款帳戶", now);
  ins.run("013", "25801470360001", "聯防平台：假投資出金稅金收款帳戶", now);
}
