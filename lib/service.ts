import { q } from "./db";
import type { Session } from "./auth";
import { calcLoan, loanStatus, payoffQuote, type LoanParams, type PaymentLite } from "./loan";
import { todayKH } from "./util";

export interface Org {
  id: number; name: string; address: string; phone: string; telegram: string; logo: string;
  mode: "single" | "multi"; agent_mode: "agents" | "solo"; font: string; active: boolean;
}

export async function getOrg(id: number): Promise<Org | null> {
  const r = await q<Org>("SELECT * FROM orgs WHERE id=$1", [id]);
  return r[0] || null;
}

/** លក្ខខណ្ឌកំណត់ទិន្នន័យតាមតួនាទី */
export function scope(s: Session, alias: string, params: any[]) {
  let sql = `${alias}.org_id=$${params.push(s.org)}`;
  if (s.role !== "owner" && s.branch) sql += ` AND ${alias}.branch_id=$${params.push(s.branch)}`;
  if (s.role === "agent") sql += ` AND ${alias}.agent_id=$${params.push(s.uid)}`;
  return sql;
}

export const loanCode = (id: number, start: string) => `LN-${start.replace(/-/g, "")}-${String(id).padStart(3, "0")}`;

export const paramsOf = (r: any): LoanParams => ({
  principal: Number(r.principal), currency: r.currency, rate: Number(r.rate), rateType: r.rate_type,
  term: Number(r.term), termUnit: r.term_unit, start: r.start_date, loanType: r.loan_type, freq: r.freq,
  dayRule: r.day_rule, admType: r.adm_type, admVal: Number(r.adm_val), colType: r.col_type,
  colVal: Number(r.col_val), feeMode: r.fee_mode,
});

export async function holidaysOf(org: number): Promise<string[]> {
  const r = await q<{ hdate: string }>("SELECT hdate FROM holidays WHERE org_id=$1", [org]);
  return r.map((x) => x.hdate);
}

const intArr = (a: number[]) => `{${a.join(",")}}`;
export { intArr };

export interface LoanFilter {
  asOf?: string; id?: number; branch?: number; agent?: number; customer?: number; ids?: number[];
}

/** ទាញកម្ចី + គណនាស្ថានភាព */
export async function loadLoans(s: Session, f: LoanFilter = {}, detail = false) {
  const today = f.asOf || todayKH();
  const params: any[] = [];
  const where = [scope(s, "l", params)];
  if (f.id) where.push(`l.id=$${params.push(f.id)}`);
  if (f.branch) where.push(`l.branch_id=$${params.push(f.branch)}`);
  if (f.agent) where.push(`l.agent_id=$${params.push(f.agent)}`);
  if (f.customer) where.push(`l.customer_id=$${params.push(f.customer)}`);
  const rows = await q<any>(
    `SELECT l.*, c.name AS customer_name, c.phone AS customer_phone, c.address AS customer_address,
            c.gender AS customer_gender, c.dob AS customer_dob, c.id_no AS customer_id_no, c.id_date AS customer_id_date,
            (c.photo <> '') AS has_photo, a.name AS agent_name, b.name AS branch_name
     FROM loans l JOIN customers c ON c.id=l.customer_id
     LEFT JOIN users a ON a.id=l.agent_id LEFT JOIN branches b ON b.id=l.branch_id
     WHERE ${where.join(" AND ")} ORDER BY l.id DESC`,
    params,
  );
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const pays = await q<any>(
    "SELECT * FROM payments WHERE loan_id = ANY($1::int[]) ORDER BY pay_date, id", [intArr(ids)],
  );
  const hol = await holidaysOf(s.org);
  const byLoan = new Map<number, any[]>();
  for (const p of pays) {
    if (!byLoan.has(p.loan_id)) byLoan.set(p.loan_id, []);
    byLoan.get(p.loan_id)!.push(p);
  }
  return rows.map((r) => {
    const p = paramsOf(r);
    const calc = calcLoan(p, hol);
    const lp = (byLoan.get(r.id) || []);
    const lite: PaymentLite[] = lp.map((x) => ({
      pay_date: x.pay_date, inst_nos: x.inst_nos || [], kind: x.kind,
      principal: Number(x.principal), interest: Number(x.interest), fee: Number(x.fee), discount: Number(x.discount),
    }));
    const st = loanStatus(p, calc, lite, today);
    const dueRows = st.overdueRows;
    const dueToday = dueRows.filter((x) => x.date === today);
    const late = dueRows.filter((x) => x.date < today);
    const incl = p.feeMode === "included";
    const amt = (rs: typeof dueRows) => ({
      count: rs.length,
      principal: rs.reduce((a, x) => a + x.principal, 0),
      interest: rs.reduce((a, x) => a + x.interest, 0),
      fee: incl ? rs.reduce((a, x) => a + x.admFee + x.colFee, 0) : 0,
    });
    const out: any = {
      id: r.id, code: loanCode(r.id, r.start_date), customer_id: r.customer_id, customer_name: r.customer_name,
      customer_phone: r.customer_phone, has_photo: r.has_photo,
      branch_id: r.branch_id, branch_name: r.branch_name || "", agent_id: r.agent_id, agent_name: r.agent_name || "",
      params: p, note: r.note, created_at: r.created_at,
      count: calc.count, totalInterest: calc.totalInterest, totalOwed: calc.totalOwed, feeTotal: calc.feeTotal,
      principalPer: calc.principalPer,
      status: st.label, paidCount: st.paidCount, nextNo: st.nextNo, nextDate: st.nextDate,
      overdueCount: late.length, overdueDays: st.overdueDays, dueNow: amt(dueRows), dueToday: amt(dueToday), late: amt(late),
      collected: st.collectedTotal, collectedPrincipal: st.collectedPrincipal, collectedInterest: st.collectedInterest,
      collectedFee: st.collectedFee, principalLeft: st.principalLeft, remaining: st.remaining, carry: st.carry,
      closed: st.closed,
    };
    if (detail) {
      out.customer = {
        id: r.customer_id, name: r.customer_name, phone: r.customer_phone, address: r.customer_address,
        gender: r.customer_gender, dob: r.customer_dob, id_no: r.customer_id_no, id_date: r.customer_id_date,
        has_photo: r.has_photo,
      };
      out.rows = calc.rows;
      out.paidNos = [...st.paidNos];
      out.payments = lp.map((x) => ({
        id: x.id, pay_date: x.pay_date, inst_nos: x.inst_nos, kind: x.kind, principal: Number(x.principal),
        interest: Number(x.interest), fee: Number(x.fee), discount: Number(x.discount), receiver: x.receiver, note: x.note,
      }));
      out.payoff = payoffQuote(p, calc, st, 0);
      out.calc = { admTotal: calc.admTotal, colTotal: calc.colTotal, unit: calc.unit };
    }
    return out;
  });
}
