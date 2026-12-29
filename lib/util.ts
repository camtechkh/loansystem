// ឧបករណ៍រួម (client + server): ស្លាកភាសាខ្មែរ ទម្រង់លេខ/កាលបរិច្ឆេទ

export const KH_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];
export const KH_DAYS = ["អាទិត្យ", "ច័ន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍"];
const KD = "០១២៣៤៥៦៧៨៩";
export const kd = (v: string | number) => String(v).replace(/\d/g, (d) => KD[+d]);

/** ថ្ងៃនេះ (ម៉ោងភ្នំពេញ UTC+7) ជា YYYY-MM-DD */
export const todayKH = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/** "2026-01-09" → "០៩ មករា ២០២៦" */
export function fdate(s?: string | null, withDay = false) {
  if (!s || !/^\d{4}-\d{2}-\d{2}/.test(s)) return s || "";
  const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  const base = `${kd(String(d).padStart(2, "0"))} ${KH_MONTHS[m - 1]} ${kd(y)}`;
  if (!withDay) return base;
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `ថ្ងៃ${KH_DAYS[w]} ${base}`;
}
export const fdateShort = (s?: string | null) =>
  !s ? "" : `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;

export function money(v: number | null | undefined, cur: string = "USD") {
  const n = Number(v || 0);
  if (cur === "KHR") return `${Math.round(n).toLocaleString("en-US")} ៛`;
  return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
export const num = (v: number | null | undefined, cur: string = "USD") => {
  const n = Number(v || 0);
  return cur === "KHR" ? Math.round(n).toLocaleString("en-US") : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
export const curSym = (c: string) => (c === "KHR" ? "៛" : "$");
export const curName = (c: string) => (c === "KHR" ? "រៀល" : "ដុល្លារ");

export type Opt = { v: string; l: string };
export const FREQS: Opt[] = [
  { v: "daily", l: "មួយថ្ងៃ" }, { v: "weekly", l: "មួយសប្ដាហ៍" },
  { v: "biweekly", l: "២សប្ដាហ៍" }, { v: "monthly", l: "មួយខែ" },
];
export const RATE_TYPES: Opt[] = [
  { v: "monthly", l: "ការប្រចាំខែ (%/ខែ)" }, { v: "weekly", l: "ការប្រចាំសប្ដាហ៍ (%/សប្ដាហ៍)" },
  { v: "daily", l: "ការប្រចាំថ្ងៃ (%/ថ្ងៃ)" }, { v: "flat_pct", l: "បង់ការសរុប (% លើប្រាក់កម្ចី)" },
  { v: "flat_amt", l: "ការគិតលុយសរុប (ចំនួនលុយ)" },
];
export const TERM_UNITS: Opt[] = [{ v: "month", l: "ខែ" }, { v: "day", l: "ថ្ងៃ" }];
export const LOAN_TYPES: Opt[] = [{ v: "fixed", l: "ថេរ (គិតលើប្រាក់ដើមទាំងអស់)" }, { v: "declining", l: "ថយ (គិតលើប្រាក់ដើមនៅសល់)" }];
export const DAY_RULES: Opt[] = [
  { v: "none", l: "រាល់ថ្ងៃមិនដក" }, { v: "holidays", l: "ដកថ្ងៃបុណ្យជាតិ" },
  { v: "sunday", l: "ដកថ្ងៃអាទិត្យ" }, { v: "satsun", l: "ដកថ្ងៃសៅរ៍និងអាទិត្យ" },
  { v: "holsatsun", l: "ដកបុណ្យជាតិ និងសៅរ៍អាទិត្យ" },
];
export const FEE_TYPES: Opt[] = [
  { v: "", l: "គ្មាន" }, { v: "pct", l: "ភាគរយ (%)" }, { v: "pct_day", l: "ភាគរយ/ថ្ងៃ" },
  { v: "pct_week", l: "ភាគរយ/សប្ដាហ៍" }, { v: "pct_month", l: "ភាគរយ/ខែ" },
  { v: "amt", l: "ចំនួនលុយ" }, { v: "amt_day", l: "ចំនួនលុយ/ថ្ងៃ" },
  { v: "amt_week", l: "ចំនួនលុយ/សប្ដាហ៍" }, { v: "amt_month", l: "ចំនួនលុយ/ខែ" },
];
export const FEE_MODES: Opt[] = [
  { v: "included", l: "បូកក្នុងតារាងបង់" }, { v: "separate", l: "តារាងសេវាដាច់ដោយឡែក" },
];
export const ROLES: Record<string, string> = {
  super: "អ្នកគ្រប់គ្រងប្រព័ន្ធ", owner: "ម្ចាស់/អ្នកគ្រប់គ្រងធំ", manager: "អ្នកគ្រប់គ្រងសាខា", agent: "ភ្នាក់ងារ/បុគ្គលិកប្រមូល",
};
export const STATUS_LABEL: Record<string, string> = {
  closed: "បានបង់ចប់", payoff: "បានបង់ផ្ដាច់", due_today: "ដល់ថ្ងៃបង់", not_due: "មិនទាន់ដល់ពេល", overdue: "ហួសកំណត់",
};
export const STATUS_COLOR: Record<string, string> = {
  closed: "green", payoff: "green", due_today: "blue", not_due: "yellow", overdue: "red",
};
export const lab = (opts: Opt[], v: string) => opts.find((o) => o.v === v)?.l ?? v;

export const FONTS = [
  "Kantumruy Pro", "Noto Sans Khmer", "Battambang", "Hanuman", "Siemreap", "Content", "Khmer",
];

/** តម្លៃអត្រាបង្ហាញ: ឧ. "2% /សប្ដាហ៍" */
export function rateText(rate: number, rateType: string, cur: string) {
  if (rateType === "flat_amt") return money(rate, cur);
  const pct = (v: number, hi: number) => (v > hi ? v : v * 100);
  const unit: Record<string, string> = { monthly: "/ខែ", weekly: "/សប្ដាហ៍", daily: "/ថ្ងៃ", flat_pct: " (សរុប)" };
  const v = rateType === "daily" ? pct(rate, 0.01) : rateType === "weekly" ? pct(rate, 0.0999) : pct(rate, 1);
  return `${+v.toFixed(4)}%${unit[rateType] || ""}`;
}

export const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + (f(x) || 0), 0);
export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
