// ប្រព័ន្ធគណនាកម្ចី — ចម្លងច្បាប់គណនាពី Excel "តារាងបង់ប្រាក់ខ្នាតតូច_និងមធ្យម_V2"
// (តារាងអតិថិជនខ្ចី + តារាងបង់ប្រាក់). សាកល្បងប្រៀបធៀបជាមួយលទ្ធផល Excel ក្នុង scripts/test-calc.ts

export type Currency = "USD" | "KHR";
export type Freq = "daily" | "weekly" | "biweekly" | "monthly";
export type RateType = "monthly" | "weekly" | "daily" | "flat_pct" | "flat_amt";
export type TermUnit = "day" | "month";
export type LoanType = "fixed" | "declining";
export type DayRule = "none" | "holidays" | "sunday" | "satsun" | "holsatsun";
export type FeeType =
  | "" | "pct" | "pct_day" | "pct_week" | "pct_month"
  | "amt" | "amt_day" | "amt_week" | "amt_month";
export type FeeMode = "included" | "separate";

export interface LoanParams {
  principal: number;
  currency: Currency;
  rate: number;
  rateType: RateType;
  term: number;
  termUnit: TermUnit;
  start: string; // YYYY-MM-DD
  loanType: LoanType;
  freq: Freq;
  dayRule: DayRule;
  admType: FeeType;
  admVal: number;
  colType: FeeType;
  colVal: number;
  feeMode: FeeMode;
}

export interface ScheduleRow {
  no: number;
  date: string;
  principal: number;
  interest: number;
  admFee: number; // ថ្លៃសេវារដ្ឋបាល
  colFee: number; // ថ្លៃសេវាប្រមូល
  total: number; // សរុបត្រូវបង់ក្នុងតារាង (រួមថ្លៃសេវា បើ feeMode=included)
  balance: number; // ប្រាក់ដើមនៅសល់
}

export interface LoanCalc {
  count: number;
  unit: number; // ខ្នាតបង្គត់
  feeUnit: number;
  principalPer: number;
  totalInterest: number;
  admTotal: number;
  colTotal: number;
  feeTotal: number;
  totalOwed: number;
  rows: ScheduleRow[];
}

const MULT: Record<Freq, number> = { daily: 1, weekly: 7.5, biweekly: 15, monthly: 30 };
const STEP: Record<Freq, number> = { daily: 1, weekly: 7, biweekly: 14, monthly: 30 };

export const floorTo = (x: number, u: number) => Math.floor(x / u + 1e-9) * u;
const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const roundTo = (x: number, u: number) => Math.round(x / u + 1e-9) * u;

// ---------- កាលបរិច្ឆេទ (UTC, YYYY-MM-DD) ----------
const toMs = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const fmtDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => fmtDate(toMs(s) + n * 86400000);
export const diffDays = (a: string, b: string) => Math.round((toMs(a) - toMs(b)) / 86400000);
export const dow = (s: string) => new Date(toMs(s)).getUTCDay(); // 0=អាទិត្យ

/** ស្មើនឹង WORKDAY / WORKDAY.INTL របស់ Excel (n>0) */
export function addWorkdays(start: string, n: number, weekend: number[], holidays: Set<string>) {
  let d = start;
  let left = n;
  let guard = 0;
  while (left > 0 && guard++ < 20000) {
    d = addDays(d, 1);
    if (weekend.includes(dow(d)) || holidays.has(d)) continue;
    left--;
  }
  return d;
}

const RULE_WEEKEND: Record<DayRule, number[]> = {
  none: [], holidays: [], sunday: [0], satsun: [0, 6], holsatsun: [0, 6],
};
const RULE_USE_HOLIDAY: Record<DayRule, boolean> = {
  none: false, holidays: true, sunday: false, satsun: false, holsatsun: true,
};

export function nextDate(base: string, steps: number, freq: Freq, rule: DayRule, hol: Set<string>) {
  if (rule === "none") return addDays(base, steps);
  return addWorkdays(base, steps, RULE_WEEKEND[rule], RULE_USE_HOLIDAY[rule] ? hol : new Set());
}

// ---------- ការគណនាកម្ចី ----------
export function installmentCount(p: Pick<LoanParams, "term" | "termUnit" | "freq">) {
  const { term: M, termUnit, freq } = p;
  if (termUnit === "day") {
    const v = freq === "daily" ? M : freq === "weekly" ? M / 7 : freq === "biweekly" ? M / 14 : M / 30;
    return Math.ceil(v - 1e-9);
  }
  const v = freq === "daily" ? M * 30 : freq === "weekly" ? M * 4 : freq === "biweekly" ? (M * 30) / 15 : M;
  return Math.ceil(v - 1e-9);
}

export function roundUnit(currency: Currency, freq: Freq) {
  return currency === "KHR" ? (freq === "daily" ? 100 : 1000) : 1;
}

export function normRate(p: Pick<LoanParams, "rate" | "rateType">) {
  const K = p.rate;
  if (p.rateType === "flat_amt") return K;
  if (p.rateType === "daily") return K > 0.01 ? K / 100 : K;
  if (p.rateType === "weekly") return K > 0.0999 ? K / 100 : K;
  return K > 1 ? K / 100 : K;
}

/** អត្រាស្មើភាពរាល់ខែ (AA) */
export function monthlyRate(p: Pick<LoanParams, "rate" | "rateType">) {
  const BA = normRate(p);
  if (p.rateType === "flat_amt") return p.rate;
  if (p.rateType === "daily") return BA * 30;
  if (p.rateType === "weekly") return BA * 4;
  return BA;
}

export function feeTotal(
  type: FeeType, val: number, principal: number, totalDays: number, feeUnit: number,
) {
  if (!type || !val) return 0;
  const base = type.startsWith("pct") ? (principal * val) / 100 : val;
  const mult = type.endsWith("_day") ? totalDays
    : type.endsWith("_week") ? totalDays / 7
    : type.endsWith("_month") ? totalDays / 30 : 1;
  return round2(roundTo(base * mult, feeUnit));
}

export function calcLoan(p: LoanParams, holidays: string[] | Set<string> = []): LoanCalc {
  const hol = holidays instanceof Set ? holidays : new Set(holidays);
  const U = installmentCount(p);
  const P = p.principal;
  const totalDays = p.termUnit === "day" ? p.term : p.term * 30;
  const unit = roundUnit(p.currency, p.freq);
  const feeUnit = p.currency === "KHR" ? (p.freq === "daily" ? 100 : 1000) : 0.01;
  const mult = MULT[p.freq];
  const AA = monthlyRate(p);
  const AI = floorTo((P / totalDays) * mult, unit);

  // ការប្រាក់សរុប (V)
  let V: number;
  if (p.rateType === "flat_amt") V = AA;
  else if (p.rateType === "flat_pct") V = P * AA;
  else if (p.loanType === "declining") {
    const u2 = p.currency === "KHR" ? 1000 : 1;
    V = ((AA * mult) / 30) * (U * P - floorTo((P / totalDays) * mult, u2) * U * (U - 1) / 2);
  } else V = U * ((P * AA * mult) / 30);
  V = round2(V);

  // ថ្លៃសេវា
  const admTotal = feeTotal(p.admType, p.admVal, P, totalDays, feeUnit);
  const colTotal = feeTotal(p.colType, p.colVal, P, totalDays, feeUnit);
  const admPer = U ? round2(Math.floor(admTotal / U / feeUnit + 1e-6) * feeUnit) : 0;
  const colPer = U ? round2(Math.floor(colTotal / U / feeUnit + 1e-6) * feeUnit) : 0;
  const admLast = round2(admTotal - (U - 1) * admPer);
  const colLast = round2(colTotal - (U - 1) * colPer);
  const included = p.feeMode === "included";

  const rows: ScheduleRow[] = [];
  let date = p.freq === "daily" ? addDays(p.start, -1) : p.start;
  let balance = P;
  let intSum = 0;
  const step = STEP[p.freq];
  for (let i = 1; i <= U; i++) {
    date = nextDate(date, step, p.freq, p.dayRule, hol);
    const last = i === U;
    const principal = last ? round2(P - (U - 1) * AI) : AI;
    let interest: number;
    if (last) interest = round2(V - intSum);
    else if (p.rateType === "flat_amt") interest = floorTo(AA / U, unit);
    else if (p.rateType === "flat_pct") interest = floorTo((P * AA) / U, unit);
    else {
      const base = p.loanType === "declining" ? P - (i - 1) * AI : P;
      interest = floorTo((base * AA * mult) / 30, unit);
    }
    intSum += interest;
    const admFee = last ? admLast : admPer;
    const colFee = last ? colLast : colPer;
    balance = round2(balance - principal);
    rows.push({
      no: i, date, principal, interest, admFee, colFee,
      total: round2(principal + interest + (included ? admFee + colFee : 0)),
      balance,
    });
  }
  const feeSum = round2(admTotal + colTotal);
  return {
    count: U, unit, feeUnit, principalPer: AI, totalInterest: V,
    admTotal, colTotal, feeTotal: feeSum,
    totalOwed: round2(P + V + (included ? feeSum : 0)),
    rows,
  };
}

// ---------- ស្ថានភាព និងការប្រមូល ----------
export interface PaymentLite {
  id?: number;
  pay_date: string;
  inst_nos: number[]; // លេខគ្រាដែលបានបង់
  kind: "regular" | "payoff";
  principal: number;
  interest: number;
  fee: number;
  discount?: number;
}

export interface LoanStatus {
  paidNos: Set<number>;
  paidCount: number;
  nextNo: number | null;
  nextDate: string | null;
  dueCount: number; // គ្រាដល់កំណត់ (ដល់ថ្ងៃនេះ)
  overdueRows: ScheduleRow[]; // គ្រាដល់កំណត់ មិនទាន់បង់
  overduePrincipal: number;
  overdueInterest: number;
  overdueFee: number;
  overdueTotal: number;
  overdueDays: number;
  collectedTotal: number;
  collectedPrincipal: number;
  collectedInterest: number;
  collectedFee: number;
  principalLeft: number;
  remaining: number; // ចំនួននៅខ្វះ
  closed: boolean; // បានបង់ផ្ដាច់ ឬ បង់ចប់
  paidOff: boolean;
  label: "closed" | "payoff" | "due_today" | "not_due" | "overdue" | "no_schedule";
  carry: number; // លើស(+)/ខ្វះ(−) សរុប ធៀបនឹងចំនួនត្រូវបង់
}

export function loanStatus(
  p: LoanParams, calc: LoanCalc, pays: PaymentLite[], today: string,
): LoanStatus {
  const included = p.feeMode === "included";
  const paidNos = new Set<number>();
  let collectedPrincipal = 0, collectedInterest = 0, collectedFee = 0, paidOff = false, expected = 0;
  for (const pm of pays) {
    collectedPrincipal += pm.principal;
    collectedInterest += pm.interest;
    collectedFee += pm.fee;
    if (pm.kind === "payoff") paidOff = true;
    for (const n of pm.inst_nos) {
      paidNos.add(n);
      const r = calc.rows[n - 1];
      if (r) expected += r.principal + r.interest + (included ? r.admFee + r.colFee : 0);
    }
  }
  const collectedTotal = round2(collectedPrincipal + collectedInterest + collectedFee);
  const due = calc.rows.filter((r) => r.date <= today);
  const overdueRows = due.filter((r) => !paidNos.has(r.no));
  const sum = (f: (r: ScheduleRow) => number) => round2(overdueRows.reduce((a, r) => a + f(r), 0));
  const overduePrincipal = sum((r) => r.principal);
  const overdueInterest = sum((r) => r.interest);
  const overdueFee = included ? sum((r) => r.admFee + r.colFee) : 0;
  const next = calc.rows.find((r) => !paidNos.has(r.no)) || null;
  const finished = !next;
  const closed = paidOff || finished;
  const overdueDays = overdueRows.length ? diffDays(today, overdueRows[0].date) : 0;
  let label: LoanStatus["label"];
  if (paidOff) label = "payoff";
  else if (finished) label = "closed";
  else if (next!.date === today) label = "due_today";
  else if (next!.date > today) label = "not_due";
  else label = "overdue";
  const principalLeft = paidOff ? 0 : round2(P0(p) - collectedPrincipal);
  const owed = calc.totalOwed;
  const remaining = paidOff ? 0 : Math.max(0, round2(owed - (included ? collectedTotal : collectedPrincipal + collectedInterest)));
  return {
    paidNos, paidCount: paidNos.size, nextNo: next?.no ?? null, nextDate: next?.date ?? null,
    dueCount: due.length, overdueRows, overduePrincipal, overdueInterest, overdueFee,
    overdueTotal: round2(overduePrincipal + overdueInterest + overdueFee), overdueDays,
    collectedTotal, collectedPrincipal: round2(collectedPrincipal),
    collectedInterest: round2(collectedInterest), collectedFee: round2(collectedFee),
    principalLeft, remaining, closed, paidOff, label,
    carry: round2((included ? collectedTotal : collectedPrincipal + collectedInterest) - expected),
  };
}
const P0 = (p: LoanParams) => p.principal;

/** ចំនួនត្រូវបង់ផ្ដាច់ (Excel: សន្លឹក "បង់ផ្ដាច់ និងកម្ចីថ្មី") */
export function payoffQuote(p: LoanParams, calc: LoanCalc, st: LoanStatus, discount = 0) {
  const principal = Math.max(0, st.principalLeft);
  const interestLeft = Math.max(0, round2(calc.totalInterest - st.collectedInterest));
  const feesLeft = p.feeMode === "included" ? Math.max(0, round2(calc.feeTotal - st.collectedFee)) : 0;
  const gross = round2(principal + interestLeft + feesLeft);
  let d = Math.min(Math.max(0, discount), gross);
  // ដកពីការប្រាក់ → ថ្លៃសេវា → ប្រាក់ដើម តាមលំដាប់
  const dI = Math.min(d, interestLeft); d -= dI;
  const dF = Math.min(d, feesLeft); d -= dF;
  const dP = Math.min(d, principal);
  return {
    principal: round2(principal - dP),
    interest: round2(interestLeft - dI),
    fee: round2(feesLeft - dF),
    gross, discount: round2(dI + dF + dP),
    total: round2(gross - dI - dF - dP),
    principalOrig: principal, interestOrig: interestLeft, feeOrig: feesLeft,
  };
}
