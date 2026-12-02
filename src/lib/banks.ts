// 本平台模擬的銀行（虛構），以及常見金融機構代碼（供轉帳下拉選單使用）
export const OWN_BANK = { code: "998", name: "燈塔銀行" };

export const BANKS: { code: string; name: string }[] = [
  OWN_BANK,
  { code: "004", name: "臺灣銀行" },
  { code: "005", name: "土地銀行" },
  { code: "006", name: "合作金庫" },
  { code: "007", name: "第一銀行" },
  { code: "008", name: "華南銀行" },
  { code: "009", name: "彰化銀行" },
  { code: "012", name: "台北富邦" },
  { code: "013", name: "國泰世華" },
  { code: "017", name: "兆豐銀行" },
  { code: "700", name: "中華郵政" },
  { code: "803", name: "聯邦銀行" },
  { code: "806", name: "元大銀行" },
  { code: "807", name: "永豐銀行" },
  { code: "808", name: "玉山銀行" },
  { code: "812", name: "台新銀行" },
  { code: "822", name: "中國信託" },
];

export function bankName(code: string) {
  return BANKS.find((b) => b.code === code)?.name ?? `銀行 ${code}`;
}

// NT$ 與數字之間用不換行空白，金額不會被拆成兩行
export const ntd = (n: number) => `NT$\u00a0${n.toLocaleString("zh-TW")}`;

export function maskAccount(acc: string) {
  return acc.length <= 5 ? acc : `${"*".repeat(Math.max(0, acc.length - 5))}${acc.slice(-5)}`;
}
