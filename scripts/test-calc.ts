import fs from "node:fs";
import { calcLoan, type LoanParams } from "../lib/loan";

const fx = JSON.parse(fs.readFileSync(new URL("./fixtures.json", import.meta.url), "utf8"));
const hol: [string, string][] = JSON.parse(
  fs.readFileSync(new URL("../lib/holidays-kh-2026.json", import.meta.url), "utf8"),
);
const H = hol.map((h) => h[0]);

const cur: any = { "ដុល្លារ": "USD", "រៀល": "KHR" };
const freq: any = { "មួយថ្ងៃ": "daily", "មួយសប្ដាហ៍": "weekly", "២សប្ដាហ៍": "biweekly", "មួយខែ": "monthly" };
const rt: any = { "ការប្រចាំខែ": "monthly", "ការប្រចាំសប្ដាហ៍": "weekly", "ការប្រចាំថ្ងៃ": "daily", "បង់ការសរុប": "flat_pct", "ការគិតលុយសរុប": "flat_amt" };
const rule: any = { "រាល់ថ្ងៃមិនដក": "none", "ដកថ្ងៃបុណ្យជាតិ": "holidays", "ដកថ្ងៃអាទិត្យ": "sunday", "ដកថ្ងៃសៅរ៍និងអាទិត្យ": "satsun", "ដកបុណ្យជាតិ និងសៅរ៍អាទិត្យ": "holsatsun" };
const fee: any = {
  "ភាគរយ (%)": "pct", "ភាគរយ/ថ្ងៃ": "pct_day", "ភាគរយ/សប្ដាហ៍": "pct_week", "ភាគរយ/ខែ": "pct_month",
  "ចំនួនលុយ": "amt", "ចំនួនលុយ/ថ្ងៃ": "amt_day", "ចំនួនលុយ/សប្ដាហ៍": "amt_week", "ចំនួនលុយ/ខែ": "amt_month",
};

let fails = 0, checks = 0;
const eq = (name: string, a: number, b: number) => {
  checks++;
  if (Math.abs(a - b) > 0.005) { fails++; console.log("  ✗", name, "ours=", a, "excel=", b); }
};

for (const t of fx) {
  const i = t.inp;
  const p: LoanParams = {
    principal: i.principal, currency: cur[i.currency], rate: i.rate, rateType: rt[i.rateType],
    term: i.term, termUnit: i.unit === "ថ្ងៃ" ? "day" : "month", start: i.start,
    loanType: i.loanType === "ថយ" ? "declining" : "fixed", freq: freq[i.freq], dayRule: rule[i.rule],
    admType: fee[i.admType] || "", admVal: i.admVal || 0, colType: fee[i.colType] || "", colVal: i.colVal || 0,
    feeMode: i.feeMode === "តារាងសេវាដាច់ដោយឡែក" ? "separate" : "included",
  };
  const c = calcLoan(p, H);
  console.log(`${i.name}: ${i.currency} ${i.rateType} ${i.freq} ${i.rule} ${i.loanType} → ${c.count} គ្រា`);
  eq("count", c.count, t.tot.U);
  eq("V interest", c.totalInterest, t.tot.V);
  eq("W owed", c.totalOwed, t.tot.W);
  eq("AI principal/inst", c.principalPer, t.tot.AI);
  eq("AQ adm", c.admTotal, t.tot.AQ);
  eq("AR col", c.colTotal, t.tot.AR);
  t.rows.forEach((r: any, k: number) => {
    const o = c.rows[k];
    if (!o) { fails++; console.log("  ✗ missing row", k + 1); return; }
    checks++;
    if (o.date !== r.date) { fails++; console.log("  ✗ date row", k + 1, o.date, "vs", r.date); }
    eq(`row${k + 1} principal`, o.principal, r["ប្រាក់ដើមត្រូវបង់"]);
    eq(`row${k + 1} interest`, o.interest, r["ការប្រាក់ត្រូវបង់"] ?? 0);
    if (t.tot.AX === 1) eq(`row${k + 1} adm`, o.admFee, r["ថ្លៃសេវារដ្ឋបាល"] ?? 0);
    if (t.tot.AX === 1 && r["ថ្លៃសេវាប្រមូល"] != null) eq(`row${k + 1} col`, o.colFee, r["ថ្លៃសេវាប្រមូល"]);
    eq(`row${k + 1} balance`, o.balance, r["ប្រាក់ដើមនៅសល់"]);
    if (r["ប្រាក់ត្រូវបង់សរុប"] != null) eq(`row${k + 1} total`, o.total, r["ប្រាក់ត្រូវបង់សរុប"]);
  });
}
console.log(`\nបានត្រួតពិនិត្យ ${checks} ចំណុច · ខុស ${fails}`);
process.exit(fails ? 1 : 0);
