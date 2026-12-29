import bcrypt from "bcryptjs";
import { q } from "./db";
import type { Session } from "./auth";
import { calcLoan, addDays, type LoanParams } from "./loan";
import { getOrg, holidaysOf, intArr } from "./service";
import { todayKH } from "./util";
import { ApiError } from "./api";

const NAMES = [
  ["ស៊ុន សុភ័ក្ត្រ", "ប្រុស"], ["ជា សុវណ្ណារី", "ស្រី"], ["ហេង វិសាល", "ប្រុស"], ["គឹម ស្រីនិច", "ស្រី"],
  ["ឡុញ ដារ៉ា", "ប្រុស"], ["ចាន់ ម៉ាលីស", "ស្រី"], ["ម៉ម រតនា", "ប្រុស"], ["ប៉ូច សុខា", "ស្រី"],
  ["សុខ បញ្ញា", "ប្រុស"], ["យិន ស្រីល័ក្ខ", "ស្រី"], ["ឈឹម សុធារី", "ស្រី"], ["តាំង វុឌ្ឍី", "ប្រុស"],
  ["អ៊ុំ ចរិយា", "ស្រី"], ["ប្រាក់ សុវត្ថិ", "ប្រុស"], ["លី ពិសី", "ស្រី"], ["នួន ពិសិដ្ឋ", "ប្រុស"],
] as const;
const PLACES = ["ភ្នំពេញ", "កណ្ដាល", "កំពង់ចាម", "សៀមរាប", "បាត់ដំបង", "តាកែវ"];

/** បង្កើតទិន្នន័យគំរូ (អតិថិជន កម្ចី ការបង់ប្រាក់) សម្រាប់សាកល្បង */
export async function seedDemo(s: Session) {
  const org = (await getOrg(s.org))!;
  const ex = await q<{ n: number }>("SELECT count(*)::int n FROM customers WHERE org_id=$1 AND demo", [s.org]);
  if (ex[0].n > 0) throw new ApiError(400, "មានទិន្នន័យគំរូរួចហើយ — សូមលុបគំរូចាស់ជាមុនសិន");
  let branches = await q<{ id: number }>("SELECT id FROM branches WHERE org_id=$1 AND active ORDER BY id", [s.org]);
  if (org.mode === "multi" && branches.length < 2) {
    for (const n of ["សាខាសៀមរាប", "សាខាបាត់ដំបង"]) {
      await q("INSERT INTO branches(org_id,name,address,demo) VALUES($1,$2,$3,true)", [s.org, n, n.replace("សាខា", "ខេត្ត")]);
    }
    branches = await q("SELECT id FROM branches WHERE org_id=$1 AND active ORDER BY id", [s.org]);
  }
  const agentsByBranch = new Map<number, number[]>();
  if (org.agent_mode === "agents") {
    for (const b of branches) {
      let ag = await q<{ id: number }>("SELECT id FROM users WHERE org_id=$1 AND branch_id=$2 AND role='agent' AND active ORDER BY id", [s.org, b.id]);
      if (ag.length < 2) {
        for (let n = ag.length + 1; n <= 2; n++) {
          const un = `ag${s.org}b${b.id}n${n}`;
          await q("INSERT INTO users(org_id,branch_id,username,pass_hash,name,role,demo) VALUES($1,$2,$3,$4,$5,'agent',true) ON CONFLICT DO NOTHING",
            [s.org, b.id, un, bcrypt.hashSync("123456", 8), `ភ្នាក់ងារ ${n} (${un})`]);
        }
        ag = await q("SELECT id FROM users WHERE org_id=$1 AND branch_id=$2 AND role='agent' AND active ORDER BY id", [s.org, b.id]);
      }
      agentsByBranch.set(b.id, ag.map((x) => x.id));
    }
  }
  const today = todayKH();
  const hol = await holidaysOf(s.org);
  let created = 0;
  const PRESETS: Partial<LoanParams>[] = [
    { currency: "KHR", principal: 1000000, rate: 2, rateType: "weekly", term: 4, termUnit: "month", freq: "weekly", dayRule: "sunday", admType: "amt", admVal: 20000, colType: "amt_day", colVal: 1000 },
    { currency: "USD", principal: 2000, rate: 0.07, rateType: "daily", term: 30, termUnit: "day", freq: "daily", dayRule: "none", admType: "amt", admVal: 5, colType: "amt_day", colVal: 0.25, feeMode: "separate" },
    { currency: "USD", principal: 5000, rate: 3, rateType: "monthly", term: 12, termUnit: "month", freq: "monthly", dayRule: "holsatsun", admType: "pct", admVal: 1, colType: "pct", colVal: 0.5 },
    { currency: "KHR", principal: 3000000, rate: 2.5, rateType: "monthly", term: 6, termUnit: "month", freq: "monthly", dayRule: "satsun", loanType: "declining" },
    { currency: "USD", principal: 1200, rate: 10, rateType: "flat_pct", term: 6, termUnit: "month", freq: "biweekly", dayRule: "holidays", admType: "pct", admVal: 2 },
    { currency: "USD", principal: 800, rate: 2, rateType: "monthly", term: 8, termUnit: "month", freq: "monthly", dayRule: "none" },
    { currency: "KHR", principal: 2000000, rate: 1.5, rateType: "weekly", term: 3, termUnit: "month", freq: "weekly", dayRule: "holsatsun", loanType: "declining", admType: "pct_month", admVal: 1 },
    { currency: "USD", principal: 3000, rate: 0.1, rateType: "daily", term: 60, termUnit: "day", freq: "daily", dayRule: "sunday" },
  ];
  for (let i = 0; i < NAMES.length; i++) {
    const [name, gender] = NAMES[i];
    const br = branches[i % branches.length];
    const ags = agentsByBranch.get(br.id) || [];
    const agent = ags.length ? ags[i % ags.length] : null;
    const cu = (await q<{ id: number }>(
      `INSERT INTO customers(org_id,branch_id,agent_id,name,gender,dob,id_no,id_date,address,phone,demo)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,true) RETURNING id`,
      [s.org, br.id, agent, name, gender, `${1975 + (i * 3) % 25}-${String(1 + (i % 12)).padStart(2, "0")}-${String(3 + i).padStart(2, "0")}`,
        `0${10100000 + i * 137}`, "2022-05-10", PLACES[i % PLACES.length], `0${96000000 + i * 7919}`],
    ))[0];
    const pre = PRESETS[i % PRESETS.length];
    const p: LoanParams = {
      principal: 1000, currency: "USD", rate: 2, rateType: "monthly", term: 6, termUnit: "month",
      start: addDays(today, -(12 + ((i * 17) % 120))), loanType: "fixed", freq: "monthly", dayRule: "none",
      admType: "", admVal: 0, colType: "", colVal: 0, feeMode: "included", ...pre,
    } as LoanParams;
    const L = (await q<{ id: number }>(
      `INSERT INTO loans(org_id,branch_id,agent_id,customer_id,principal,currency,rate,rate_type,term,term_unit,start_date,loan_type,freq,day_rule,adm_type,adm_val,col_type,col_val,fee_mode)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) RETURNING id`,
      [s.org, br.id, agent, cu.id, p.principal, p.currency, p.rate, p.rateType, p.term, p.termUnit, p.start, p.loanType, p.freq, p.dayRule, p.admType, p.admVal, p.colType, p.colVal, p.feeMode],
    ))[0];
    // សន្មតថាអតិថិជនបានបង់ភាគច្រើន នៃគ្រាដល់កំណត់ (ទុកខ្លះឲ្យហួសកំណត់)
    const calc = calcLoan(p, hol);
    const dueRows = calc.rows.filter((r) => r.date <= today);
    const skip = i % 4 === 1 ? 2 : i % 4 === 3 ? 1 : 0;
    const payRows = dueRows.slice(0, Math.max(0, dueRows.length - skip));
    for (const r of payRows) {
      const inc = p.feeMode === "included";
      await q(
        `INSERT INTO payments(org_id,branch_id,agent_id,loan_id,customer_id,pay_date,inst_nos,kind,principal,interest,fee,receiver)
         VALUES($1,$2,$3,$4,$5,$6,$7::int[],'regular',$8,$9,$10,$11)`,
        [s.org, br.id, agent, L.id, cu.id, r.date, intArr([r.no]), r.principal, r.interest, inc ? r.admFee + r.colFee : 0, s.name],
      );
    }
    created++;
  }
  return { ok: true, customers: created };
}

/** លុបតែទិន្នន័យគំរូ (អតិថិជន កម្ចី ការបង់ប្រាក់ ភ្នាក់ងារ សាខាគំរូ) — ទិន្នន័យពិតមិនប៉ះពាល់ */
export async function clearDemo(s: Session) {
  const c = await q<{ id: number }>("DELETE FROM customers WHERE org_id=$1 AND demo RETURNING id", [s.org]);
  await q("DELETE FROM users WHERE org_id=$1 AND demo AND role='agent'", [s.org]);
  await q(
    `DELETE FROM branches b WHERE b.org_id=$1 AND b.demo
       AND NOT EXISTS (SELECT 1 FROM customers WHERE branch_id=b.id)
       AND NOT EXISTS (SELECT 1 FROM users WHERE branch_id=b.id)
       AND NOT EXISTS (SELECT 1 FROM loans WHERE branch_id=b.id)`, [s.org]);
  return { ok: true, customers: c.length };
}
