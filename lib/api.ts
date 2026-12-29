import bcrypt from "bcryptjs";
import { q } from "./db";
import { ensureSchema } from "./schema";
import { clearSession, setSessionCookie, type Session } from "./auth";
import { getOrg, holidaysOf, intArr, loadLoans, scope } from "./service";
import { calcLoan, type LoanParams } from "./loan";
import { todayKH } from "./util";
import HOL from "./holidays-kh-2026.json";
import { seedDemo, clearDemo, seedDemoOrgs, clearDemoOrgs } from "./seed";

export class ApiError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}
const bad = (m: string) => new ApiError(400, m);
const forbid = () => new ApiError(403, "គ្មានសិទ្ធិអនុវត្តសកម្មភាពនេះ");

const S = (v: any, max = 500) => String(v ?? "").trim().slice(0, max);
const N = (v: any, d = 0) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
const ID = (v: any) => { const n = parseInt(String(v), 10); return Number.isFinite(n) && n > 0 ? n : null; };
const D = (v: any) => { const s = S(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; };
const oneOf = (v: any, list: string[], d: string) => (list.includes(S(v)) ? S(v) : d);

type Ctx = { s: Session | null; segs: string[]; url: URL; body: any; method: string };
const need = (s: Session | null): Session => { if (!s || s.role === "super") throw new ApiError(401, "សូមចូលប្រើប្រព័ន្ធជាមុន"); return s; };
const isAdmin = (s: Session) => s.role === "owner" || s.role === "manager";

async function defaultBranch(orgId: number) {
  const r = await q<{ id: number }>("SELECT id FROM branches WHERE org_id=$1 ORDER BY id LIMIT 1", [orgId]);
  return r[0]?.id ?? null;
}

/** កំណត់សាខា/ភ្នាក់ងារសម្រាប់កំណត់ត្រាថ្មី តាមតួនាទី */
async function placement(s: Session, body: any) {
  const org = (await getOrg(s.org))!;
  let branch: number | null;
  if (s.role === "owner") branch = org.mode === "single" ? await defaultBranch(s.org) : ID(body.branch_id) ?? (await defaultBranch(s.org));
  else branch = s.branch;
  let agent: number | null = null;
  if (org.agent_mode === "agents") {
    agent = s.role === "agent" ? s.uid : ID(body.agent_id);
  }
  if (agent) {
    const a = await q("SELECT id FROM users WHERE id=$1 AND org_id=$2", [agent, s.org]);
    if (!a.length) agent = null;
  }
  return { branch, agent };
}

// ===================== AUTH =====================
async function register(ctx: Ctx) {
  const b = ctx.body;
  const username = S(b.username, 40).toLowerCase();
  const password = S(b.password, 100);
  if (!S(b.orgName)) throw bad("សូមបញ្ចូលឈ្មោះស្ថាប័ន");
  if (!/^[a-z0-9_.-]{3,}$/.test(username)) throw bad("ឈ្មោះអ្នកប្រើ ≥ ៣ តួ (a-z, 0-9, _ . -)");
  if (password.length < 6) throw bad("ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួ");
  if ((await q("SELECT 1 FROM users WHERE username=$1", [username])).length) throw bad("ឈ្មោះអ្នកប្រើនេះមានរួចហើយ");
  const mode = oneOf(b.mode, ["single", "multi"], "multi");
  const agentMode = oneOf(b.agentMode, ["agents", "solo"], "agents");
  const org = (await q<{ id: number }>(
    "INSERT INTO orgs(name,address,phone,mode,agent_mode) VALUES($1,$2,$3,$4,$5) RETURNING id",
    [S(b.orgName), S(b.address), S(b.phone, 30), mode, agentMode],
  ))[0];
  try {
    const br = (await q<{ id: number }>(
      "INSERT INTO branches(org_id,name,address,phone) VALUES($1,$2,$3,$4) RETURNING id",
      [org.id, mode === "single" ? "ការិយាល័យកណ្ដាល" : "ការិយាល័យកណ្ដាល (សាខាមេ)", S(b.address), S(b.phone, 30)],
    ))[0];
    const hash = bcrypt.hashSync(password, 10);
    const u = (await q<{ id: number }>(
      "INSERT INTO users(org_id,branch_id,username,pass_hash,name,role,phone) VALUES($1,$2,$3,$4,$5,'owner',$6) RETURNING id",
      [org.id, br.id, username, hash, S(b.name) || username, S(b.phone, 30)],
    ))[0];
    for (const [d, n] of HOL as [string, string][])
      await q("INSERT INTO holidays(org_id,hdate,name) VALUES($1,$2,$3) ON CONFLICT DO NOTHING", [org.id, d, n]);
    await setSessionCookie({ uid: u.id, org: org.id, role: "owner", branch: null, name: S(b.name) || username });
    return { ok: true };
  } catch (e) {
    await q("DELETE FROM orgs WHERE id=$1", [org.id]);
    throw e;
  }
}

async function login(ctx: Ctx) {
  const username = S(ctx.body.username, 40).toLowerCase();
  const password = S(ctx.body.password, 100);
  if (process.env.SUPER_USER && username === process.env.SUPER_USER.toLowerCase() && password === process.env.SUPER_PASS) {
    await setSessionCookie({ uid: 0, org: 0, role: "super", branch: null, name: "Super Admin" });
    return { ok: true, role: "super" };
  }
  const r = await q<any>("SELECT u.*, o.active AS org_active FROM users u JOIN orgs o ON o.id=u.org_id WHERE u.username=$1", [username]);
  const u = r[0];
  if (!u || !bcrypt.compareSync(password, u.pass_hash)) throw new ApiError(401, "ឈ្មោះអ្នកប្រើ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ");
  if (!u.active || !u.org_active) throw new ApiError(403, "គណនីនេះត្រូវបានផ្អាក");
  await setSessionCookie({ uid: u.id, org: u.org_id, role: u.role, branch: u.role === "owner" ? null : u.branch_id, name: u.name });
  return { ok: true, role: u.role };
}

async function me(ctx: Ctx) {
  const s = ctx.s;
  if (!s) throw new ApiError(401, "មិនទាន់ចូល");
  if (s.role === "super") return { user: s, org: null, branches: [] };
  const org = await getOrg(s.org);
  const branches = await q("SELECT id,name FROM branches WHERE org_id=$1 AND active ORDER BY id", [s.org]);
  const agents = s.role === "agent" ? [] : await q(
    `SELECT id,name,branch_id FROM users WHERE org_id=$1 AND role='agent' AND active ${s.role === "manager" && s.branch ? "AND branch_id=" + Number(s.branch) : ""} ORDER BY name`, [s.org]);
  return { user: s, org, branches, agents };
}

// ===================== ORG / BRANCH / USER =====================
async function orgPut(ctx: Ctx) {
  const s = need(ctx.s);
  if (s.role !== "owner") throw forbid();
  const b = ctx.body;
  await q(
    `UPDATE orgs SET name=$2,address=$3,phone=$4,telegram=$5,mode=$6,agent_mode=$7,font=$8,logo=$9 WHERE id=$1`,
    [s.org, S(b.name) || "ស្ថាប័នកម្ចី", S(b.address), S(b.phone, 30), S(b.telegram, 60),
      oneOf(b.mode, ["single", "multi"], "multi"), oneOf(b.agent_mode, ["agents", "solo"], "agents"),
      S(b.font, 40) || "Kantumruy Pro", S(b.logo, 400000)],
  );
  return { ok: true };
}

async function branches(ctx: Ctx) {
  const s = need(ctx.s);
  const id = ID(ctx.segs[1]);
  if (ctx.method === "GET") {
    const params: any[] = [s.org];
    let w = "b.org_id=$1";
    if (s.role !== "owner" && s.branch) w += ` AND b.id=$${params.push(s.branch)}`;
    return q(`SELECT b.*, (SELECT count(*)::int FROM customers c WHERE c.branch_id=b.id) AS customers,
                     (SELECT count(*)::int FROM users u WHERE u.branch_id=b.id AND u.role='agent' AND u.active) AS agents
              FROM branches b WHERE ${w} ORDER BY b.id`, params);
  }
  if (s.role !== "owner") throw forbid();
  const name = S(ctx.body.name);
  if (ctx.method === "POST") {
    if (!name) throw bad("សូមបញ្ចូលឈ្មោះសាខា");
    return (await q("INSERT INTO branches(org_id,name,address,phone) VALUES($1,$2,$3,$4) RETURNING id", [s.org, name, S(ctx.body.address), S(ctx.body.phone, 30)]))[0];
  }
  if (!id) throw bad("id");
  if (ctx.method === "PUT") {
    await q("UPDATE branches SET name=$3,address=$4,phone=$5,active=$6 WHERE id=$1 AND org_id=$2",
      [id, s.org, name, S(ctx.body.address), S(ctx.body.phone, 30), ctx.body.active !== false]);
    return { ok: true };
  }
  if (ctx.method === "DELETE") {
    const c = await q("SELECT 1 FROM customers WHERE branch_id=$1 LIMIT 1", [id]);
    if (c.length) throw bad("សាខានេះមានអតិថិជន មិនអាចលុបបានទេ (អាចបិទការប្រើប្រាស់ជំនួស)");
    await q("DELETE FROM branches WHERE id=$1 AND org_id=$2", [id, s.org]);
    return { ok: true };
  }
}

async function users(ctx: Ctx) {
  const s = need(ctx.s);
  const id = ID(ctx.segs[1]);
  if (ctx.method === "GET") {
    const params: any[] = [s.org];
    let w = "u.org_id=$1";
    if (s.role === "manager" && s.branch) w += ` AND u.branch_id=$${params.push(s.branch)}`;
    if (s.role === "agent") w += ` AND u.id=$${params.push(s.uid)}`;
    return q(`SELECT u.id,u.username,u.name,u.role,u.phone,u.active,u.branch_id,b.name AS branch_name,
                     (SELECT count(*)::int FROM customers c WHERE c.agent_id=u.id) AS customers
              FROM users u LEFT JOIN branches b ON b.id=u.branch_id WHERE ${w} ORDER BY u.role, u.name`, params);
  }
  if (!isAdmin(s)) throw forbid();
  const b = ctx.body;
  const role = s.role === "manager" ? "agent" : oneOf(b.role, ["manager", "agent", "owner"], "agent");
  const branch = s.role === "manager" ? s.branch : ID(b.branch_id) ?? (await defaultBranch(s.org));
  if (ctx.method === "POST") {
    const username = S(b.username, 40).toLowerCase();
    if (!/^[a-z0-9_.-]{3,}$/.test(username)) throw bad("ឈ្មោះអ្នកប្រើ ≥ ៣ តួ (a-z, 0-9, _ . -)");
    if (S(b.password).length < 6) throw bad("ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួ");
    if (!S(b.name)) throw bad("សូមបញ្ចូលឈ្មោះ");
    if ((await q("SELECT 1 FROM users WHERE username=$1", [username])).length) throw bad("ឈ្មោះអ្នកប្រើនេះមានរួចហើយ");
    return (await q(
      "INSERT INTO users(org_id,branch_id,username,pass_hash,name,role,phone) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
      [s.org, branch, username, bcrypt.hashSync(S(b.password), 10), S(b.name), role, S(b.phone, 30)],
    ))[0];
  }
  if (!id) throw bad("id");
  const target = (await q<any>("SELECT * FROM users WHERE id=$1 AND org_id=$2", [id, s.org]))[0];
  if (!target) throw new ApiError(404, "រកមិនឃើញ");
  if (s.role === "manager" && (target.branch_id !== s.branch || target.role !== "agent")) throw forbid();
  if (ctx.method === "PUT") {
    await q("UPDATE users SET name=$3,phone=$4,branch_id=$5,role=$6,active=$7 WHERE id=$1 AND org_id=$2",
      [id, s.org, S(b.name) || target.name, S(b.phone, 30), s.role === "manager" ? target.branch_id : branch, target.role === "owner" ? "owner" : role, b.active !== false]);
    if (S(b.password)) {
      if (S(b.password).length < 6) throw bad("ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួ");
      await q("UPDATE users SET pass_hash=$2 WHERE id=$1", [id, bcrypt.hashSync(S(b.password), 10)]);
    }
    return { ok: true };
  }
  if (ctx.method === "DELETE") {
    if (target.role === "owner") throw bad("មិនអាចលុបម្ចាស់គណនីបានទេ");
    await q("UPDATE users SET active=false WHERE id=$1 AND org_id=$2", [id, s.org]);
    return { ok: true };
  }
}

// ===================== CUSTOMERS =====================
async function customers(ctx: Ctx) {
  const s = need(ctx.s);
  const id = ID(ctx.segs[1]);
  if (id && ctx.segs[2] === "photo") {
    const params: any[] = [id];
    const r = await q<{ photo: string }>(`SELECT c.photo FROM customers c WHERE c.id=$1 AND ${scope(s, "c", params)}`, params);
    const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(r[0]?.photo || "");
    if (!m) return new Response(null, { status: 404 });
    return new Response(Buffer.from(m[2], "base64"), { headers: { "Content-Type": m[1], "Cache-Control": "private, max-age=300" } });
  }
  if (ctx.method === "GET" && !id) {
    const params: any[] = [];
    const where = [scope(s, "c", params)];
    const f = ctx.url.searchParams;
    if (f.get("q")) where.push(`(c.name ILIKE $${params.push("%" + f.get("q") + "%")} OR c.phone ILIKE $${params.length} OR c.id_no ILIKE $${params.length})`);
    if (ID(f.get("branch"))) where.push(`c.branch_id=$${params.push(ID(f.get("branch")))}`);
    if (ID(f.get("agent"))) where.push(`c.agent_id=$${params.push(ID(f.get("agent")))}`);
    return q(`SELECT c.id,c.name,c.gender,c.dob,c.id_no,c.id_date,c.address,c.phone,c.note,c.branch_id,c.agent_id,(c.photo<>'') AS has_photo,
                     b.name AS branch_name, a.name AS agent_name,
                     (SELECT count(*)::int FROM loans l WHERE l.customer_id=c.id) AS loans
              FROM customers c LEFT JOIN branches b ON b.id=c.branch_id LEFT JOIN users a ON a.id=c.agent_id
              WHERE ${where.join(" AND ")} ORDER BY c.id DESC LIMIT 2000`, params);
  }
  if (ctx.method === "GET" && id) {
    const params: any[] = [id];
    const r = await q(`SELECT c.* FROM customers c WHERE c.id=$1 AND ${scope(s, "c", params)}`, params);
    if (!r[0]) throw new ApiError(404, "រកមិនឃើញអតិថិជន");
    return r[0];
  }
  const b = ctx.body;
  const photo = S(b.photo, 400000);
  if (photo && !/^data:image\/(jpeg|png|webp);base64,/.test(photo)) throw bad("រូបថតមិនត្រឹមត្រូវ");
  if (ctx.method === "POST") {
    if (!S(b.name)) throw bad("សូមបញ្ចូលឈ្មោះអតិថិជន");
    const pl = await placement(s, b);
    return (await q(
      `INSERT INTO customers(org_id,branch_id,agent_id,name,gender,dob,id_no,id_date,address,phone,photo,note)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [s.org, pl.branch, pl.agent, S(b.name), oneOf(b.gender, ["ប្រុស", "ស្រី"], ""), D(b.dob), S(b.id_no, 40), D(b.id_date),
        S(b.address), S(b.phone, 30), photo, S(b.note)],
    ))[0];
  }
  if (!id) throw bad("id");
  const params: any[] = [id];
  const own = await q<any>(`SELECT c.* FROM customers c WHERE c.id=$1 AND ${scope(s, "c", params)}`, params);
  if (!own[0]) throw new ApiError(404, "រកមិនឃើញអតិថិជន");
  if (ctx.method === "PUT") {
    const pl = isAdmin(s) ? await placement(s, b) : { branch: own[0].branch_id, agent: own[0].agent_id };
    await q(
      `UPDATE customers SET name=$2,gender=$3,dob=$4,id_no=$5,id_date=$6,address=$7,phone=$8,note=$9,
         photo=CASE WHEN $10::text='' THEN photo WHEN $10::text='__remove__' THEN '' ELSE $10::text END,
         branch_id=$11, agent_id=$12 WHERE id=$1`,
      [id, S(b.name) || own[0].name, oneOf(b.gender, ["ប្រុស", "ស្រី"], ""), D(b.dob), S(b.id_no, 40), D(b.id_date), S(b.address),
        S(b.phone, 30), S(b.note), b.removePhoto ? "__remove__" : photo, pl.branch, pl.agent],
    );
    await q("UPDATE loans SET branch_id=$2, agent_id=$3 WHERE customer_id=$1", [id, pl.branch, pl.agent]);
    await q("UPDATE payments SET branch_id=$2, agent_id=$3 WHERE customer_id=$1", [id, pl.branch, pl.agent]);
    return { ok: true };
  }
  if (ctx.method === "DELETE") {
    if (!isAdmin(s)) throw forbid();
    await q("DELETE FROM customers WHERE id=$1", [id]);
    return { ok: true };
  }
}

// ===================== LOANS =====================
function loanFields(b: any): LoanParams {
  const principal = N(b.principal);
  const term = Math.floor(N(b.term));
  const start = D(b.start);
  if (principal <= 0) throw bad("ប្រាក់កម្ចីត្រូវធំជាង ០");
  if (term <= 0) throw bad("រយៈពេលត្រូវធំជាង ០");
  if (!start) throw bad("សូមជ្រើសកាលបរិច្ឆេទខ្ចី");
  const p: LoanParams = {
    principal, currency: oneOf(b.currency, ["USD", "KHR"], "USD") as any, rate: Math.max(0, N(b.rate)),
    rateType: oneOf(b.rateType, ["monthly", "weekly", "daily", "flat_pct", "flat_amt"], "monthly") as any,
    term, termUnit: oneOf(b.termUnit, ["month", "day"], "month") as any, start,
    loanType: oneOf(b.loanType, ["fixed", "declining"], "fixed") as any,
    freq: oneOf(b.freq, ["daily", "weekly", "biweekly", "monthly"], "monthly") as any,
    dayRule: oneOf(b.dayRule, ["none", "holidays", "sunday", "satsun", "holsatsun"], "none") as any,
    admType: oneOf(b.admType, ["", "pct", "pct_day", "pct_week", "pct_month", "amt", "amt_day", "amt_week", "amt_month"], "") as any,
    admVal: Math.max(0, N(b.admVal)),
    colType: oneOf(b.colType, ["", "pct", "pct_day", "pct_week", "pct_month", "amt", "amt_day", "amt_week", "amt_month"], "") as any,
    colVal: Math.max(0, N(b.colVal)),
    feeMode: oneOf(b.feeMode, ["included", "separate"], "included") as any,
  };
  return p;
}

async function loans(ctx: Ctx) {
  const s = need(ctx.s);
  const id = ID(ctx.segs[1]);
  const f = ctx.url.searchParams;
  if (ctx.method === "GET" && ctx.segs[1] === "preview") {
    const p = loanFields({ ...Object.fromEntries(f), });
    const hol = await holidaysOf(s.org);
    const c = calcLoan(p, hol);
    return { calc: c };
  }
  if (ctx.method === "GET") {
    const asOf = D(f.get("asOf")) || undefined;
    if (id) {
      const r = await loadLoans(s, { id, asOf }, true);
      if (!r[0]) throw new ApiError(404, "រកមិនឃើញកម្ចី");
      return r[0];
    }
    return loadLoans(s, { asOf, branch: ID(f.get("branch")) ?? undefined, agent: ID(f.get("agent")) ?? undefined, customer: ID(f.get("customer")) ?? undefined });
  }
  const b = ctx.body;
  if (ctx.method === "POST") {
    const cid = ID(b.customer_id);
    if (!cid) throw bad("សូមជ្រើសរើសអតិថិជន");
    const params: any[] = [cid];
    const cu = (await q<any>(`SELECT c.* FROM customers c WHERE c.id=$1 AND ${scope(s, "c", params)}`, params))[0];
    if (!cu) throw new ApiError(404, "រកមិនឃើញអតិថិជន");
    const p = loanFields(b);
    const org = (await getOrg(s.org))!;
    let agent = cu.agent_id;
    if (isAdmin(s) && org.agent_mode === "agents" && b.agent_id !== undefined) agent = ID(b.agent_id) ?? cu.agent_id;
    const r = (await q<{ id: number }>(
      `INSERT INTO loans(org_id,branch_id,agent_id,customer_id,principal,currency,rate,rate_type,term,term_unit,start_date,loan_type,freq,day_rule,adm_type,adm_val,col_type,col_val,fee_mode,note)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING id`,
      [s.org, cu.branch_id, agent, cid, p.principal, p.currency, p.rate, p.rateType, p.term, p.termUnit, p.start, p.loanType, p.freq,
        p.dayRule, p.admType, p.admVal, p.colType, p.colVal, p.feeMode, S(b.note)],
    ))[0];
    return r;
  }
  if (!id) throw bad("id");
  const params: any[] = [id];
  const own = (await q<any>(`SELECT l.* FROM loans l WHERE l.id=$1 AND ${scope(s, "l", params)}`, params))[0];
  if (!own) throw new ApiError(404, "រកមិនឃើញកម្ចី");
  if (!isAdmin(s)) throw forbid();
  if (ctx.method === "PUT") {
    const p = loanFields(b);
    await q(
      `UPDATE loans SET principal=$2,currency=$3,rate=$4,rate_type=$5,term=$6,term_unit=$7,start_date=$8,loan_type=$9,freq=$10,day_rule=$11,
         adm_type=$12,adm_val=$13,col_type=$14,col_val=$15,fee_mode=$16,note=$17 WHERE id=$1`,
      [id, p.principal, p.currency, p.rate, p.rateType, p.term, p.termUnit, p.start, p.loanType, p.freq, p.dayRule, p.admType, p.admVal, p.colType, p.colVal, p.feeMode, S(b.note)],
    );
    return { ok: true };
  }
  if (ctx.method === "DELETE") {
    await q("DELETE FROM loans WHERE id=$1", [id]);
    return { ok: true };
  }
}

// ===================== PAYMENTS =====================
async function payments(ctx: Ctx) {
  const s = need(ctx.s);
  const id = ID(ctx.segs[1]);
  if (ctx.method === "GET") {
    const f = ctx.url.searchParams;
    const params: any[] = [];
    const where = [scope(s, "p", params)];
    if (D(f.get("from"))) where.push(`p.pay_date >= $${params.push(D(f.get("from")))}`);
    if (D(f.get("to"))) where.push(`p.pay_date <= $${params.push(D(f.get("to")))}`);
    if (ID(f.get("branch"))) where.push(`p.branch_id=$${params.push(ID(f.get("branch")))}`);
    if (ID(f.get("agent"))) where.push(`p.agent_id=$${params.push(ID(f.get("agent")))}`);
    if (ID(f.get("loan"))) where.push(`p.loan_id=$${params.push(ID(f.get("loan")))}`);
    return q(
      `SELECT p.id,p.loan_id,p.customer_id,p.pay_date,p.inst_nos,p.kind,p.principal,p.interest,p.fee,p.discount,p.receiver,p.note,
              p.branch_id,p.agent_id,c.name AS customer_name,l.currency,b.name AS branch_name,a.name AS agent_name
       FROM payments p JOIN customers c ON c.id=p.customer_id JOIN loans l ON l.id=p.loan_id
       LEFT JOIN branches b ON b.id=p.branch_id LEFT JOIN users a ON a.id=p.agent_id
       WHERE ${where.join(" AND ")} ORDER BY p.pay_date DESC, p.id DESC LIMIT 5000`, params);
  }
  if (ctx.method === "POST") {
    const b = ctx.body;
    const loanId = ID(b.loan_id);
    if (!loanId) throw bad("សូមជ្រើសរើសកម្ចី");
    const L = (await loadLoans(s, { id: loanId }, true))[0];
    if (!L) throw new ApiError(404, "រកមិនឃើញកម្ចី");
    if (L.closed) throw bad("កម្ចីនេះបានបង់ចប់/ផ្ដាច់រួចហើយ");
    const kind = oneOf(b.kind, ["regular", "payoff"], "regular");
    let nos: number[] = (Array.isArray(b.inst_nos) ? b.inst_nos : []).map(Number).filter((n: number) => Number.isInteger(n));
    const paid = new Set<number>(L.paidNos);
    if (kind === "payoff") nos = L.rows.filter((r: any) => !paid.has(r.no)).map((r: any) => r.no);
    else {
      if (!nos.length) throw bad("សូមជ្រើសរើសលេខគ្រាដែលត្រូវបង់");
      for (const n of nos) {
        if (n < 1 || n > L.count) throw bad(`លេខគ្រា ${n} មិនត្រឹមត្រូវ`);
        if (paid.has(n)) throw bad(`គ្រាទី ${n} បានបង់រួចហើយ`);
      }
    }
    nos = [...new Set(nos)].sort((a, b2) => a - b2);
    const payDate = D(b.pay_date) || todayKH();
    const pr = Math.max(0, N(b.principal)), it = Math.max(0, N(b.interest)), fe = Math.max(0, N(b.fee));
    if (pr + it + fe <= 0) throw bad("សូមបញ្ចូលចំនួនទឹកប្រាក់ដែលបានប្រមូល");
    const row = (await q<{ id: number }>(
      `INSERT INTO payments(org_id,branch_id,agent_id,loan_id,customer_id,pay_date,inst_nos,kind,principal,interest,fee,discount,receiver,note,created_by)
       VALUES($1,$2,$3,$4,$5,$6,$7::int[],$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [s.org, L.branch_id, L.agent_id, loanId, L.customer_id, payDate, intArr(nos), kind, pr, it, fe, Math.max(0, N(b.discount)),
        S(b.receiver, 80) || s.name, S(b.note), s.uid],
    ))[0];
    return row;
  }
  if (ctx.method === "DELETE" && id) {
    if (!isAdmin(s)) throw forbid();
    const params: any[] = [id];
    const r = await q(`DELETE FROM payments p WHERE p.id=$1 AND ${scope(s, "p", params)} RETURNING id`, params);
    if (!r.length) throw new ApiError(404, "រកមិនឃើញ");
    return { ok: true };
  }
}

// ===================== COLLECT / DASHBOARD =====================
async function collect(ctx: Ctx) {
  const s = need(ctx.s);
  const f = ctx.url.searchParams;
  const asOf = D(f.get("date")) || todayKH();
  const list = await loadLoans(s, { asOf, branch: ID(f.get("branch")) ?? undefined, agent: ID(f.get("agent")) ?? undefined });
  return { asOf, items: list.filter((l) => !l.closed && l.dueNow.count > 0) };
}

/** របាយការណ៍ត្រួតពិនិត្យតាមសាខា/ភ្នាក់ងារ៖ ត្រូវប្រមូលតាមតារាង ធៀបនឹងប្រមូលបានជាក់ស្ដែង + ហួសកំណត់ */
async function supervise(ctx: Ctx) {
  const s = need(ctx.s);
  const f = ctx.url.searchParams;
  const today = todayKH();
  const from = D(f.get("from")) || today.slice(0, 8) + "01";
  const to = D(f.get("to")) || today;
  const list = await loadLoans(s, { asOf: to, branch: ID(f.get("branch")) ?? undefined, agent: ID(f.get("agent")) ?? undefined }, true);
  const loans = list.map((l: any) => {
    const incl = l.params.feeMode === "included";
    const planned = (l.rows as any[]).filter((r) => r.date >= from && r.date <= to)
      .reduce((a, r) => a + r.principal + r.interest + (incl ? r.admFee + r.colFee : 0), 0);
    const plannedCount = (l.rows as any[]).filter((r) => r.date >= from && r.date <= to).length;
    const pin = (l.payments as any[]).filter((p) => p.pay_date >= from && p.pay_date <= to);
    const collected = pin.reduce((a, p) => a + p.principal + p.interest + p.fee, 0);
    const last = (l.payments as any[]).length ? (l.payments as any[])[(l.payments as any[]).length - 1].pay_date : "";
    return {
      id: l.id, code: l.code, customer_name: l.customer_name, customer_phone: l.customer_phone,
      branch_id: l.branch_id, branch_name: l.branch_name, agent_id: l.agent_id, agent_name: l.agent_name,
      currency: l.params.currency, principal: l.params.principal, status: l.status, closed: l.closed,
      planned, plannedCount, collected, payCount: pin.length, lastPay: last,
      lateAmount: l.late.principal + l.late.interest + l.late.fee, lateCount: l.overdueCount, lateDays: l.overdueDays,
      principalLeft: l.principalLeft, customer_id: l.customer_id,
    };
  });
  return { from, to, loans };
}

async function dashboard(ctx: Ctx) {
  const s = need(ctx.s);
  const today = todayKH();
  const list = await loadLoans(s, { asOf: today });
  const params: any[] = [];
  const pays = await q<any>(
    `SELECT p.pay_date,p.principal,p.interest,p.fee,l.currency FROM payments p JOIN loans l ON l.id=p.loan_id
     WHERE ${scope(s, "p", params)} AND p.pay_date >= $${params.push(today.slice(0, 4) + "-01-01")}`, params);
  const curs = ["USD", "KHR"];
  const byCur = (c: string) => list.filter((l) => l.params.currency === c);
  const month = today.slice(0, 7);
  const kpi: any = {};
  for (const c of curs) {
    const ls = byCur(c);
    const act = ls.filter((l) => !l.closed);
    const pc = pays.filter((p) => p.currency === c);
    const tot = (ps: any[]) => ps.reduce((a, p) => a + p.principal + p.interest + p.fee, 0);
    kpi[c] = {
      loans: ls.length, active: act.length,
      disbursed: ls.reduce((a, l) => a + l.params.principal, 0),
      outstanding: act.reduce((a, l) => a + l.principalLeft, 0),
      overdueAmount: act.reduce((a, l) => a + l.late.principal + l.late.interest + l.late.fee, 0),
      overdueCount: act.filter((l) => l.overdueCount > 0).length,
      dueTodayAmount: act.reduce((a, l) => a + l.dueToday.principal + l.dueToday.interest + l.dueToday.fee, 0),
      dueTodayCount: act.filter((l) => l.dueToday.count > 0).length,
      collectedToday: tot(pc.filter((p) => p.pay_date === today)),
      collectedMonth: tot(pc.filter((p) => p.pay_date.startsWith(month))),
      incomeMonth: pc.filter((p) => p.pay_date.startsWith(month)).reduce((a, p) => a + p.interest + p.fee, 0),
    };
  }
  const months: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1 - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const series: any = {};
  for (const c of curs) series[c] = months.map((m) => Math.round(pays.filter((p) => p.currency === c && p.pay_date.startsWith(m)).reduce((a, p) => a + p.principal + p.interest + p.fee, 0)));
  const custParams: any[] = [];
  const nCust = (await q<any>(`SELECT count(*)::int AS n FROM customers c WHERE ${scope(s, "c", custParams)}`, custParams))[0]?.n ?? 0;
  const top = list.filter((l) => !l.closed && l.overdueCount > 0).sort((a, b) => b.overdueDays - a.overdueDays).slice(0, 8)
    .map((l) => ({ id: l.id, customer_name: l.customer_name, agent_name: l.agent_name, currency: l.params.currency, overdueDays: l.overdueDays, amount: l.late.principal + l.late.interest + l.late.fee, count: l.overdueCount }));
  return { today, customers: nCust, kpi, months, series, top };
}

// ===================== HOLIDAYS / SEED / ADMIN =====================
async function holidays(ctx: Ctx) {
  const s = need(ctx.s);
  if (ctx.method === "GET") return q("SELECT id,hdate,name FROM holidays WHERE org_id=$1 ORDER BY hdate", [s.org]);
  if (s.role !== "owner") throw forbid();
  if (ctx.method === "POST") {
    const d = D(ctx.body.hdate);
    if (!d) throw bad("កាលបរិច្ឆេទមិនត្រឹមត្រូវ");
    await q("INSERT INTO holidays(org_id,hdate,name) VALUES($1,$2,$3) ON CONFLICT (org_id,hdate) DO UPDATE SET name=EXCLUDED.name", [s.org, d, S(ctx.body.name, 120)]);
    return { ok: true };
  }
  if (ctx.method === "DELETE") {
    await q("DELETE FROM holidays WHERE id=$1 AND org_id=$2", [ID(ctx.segs[1]), s.org]);
    return { ok: true };
  }
}

async function adminOrgs(ctx: Ctx) {
  if (!ctx.s || ctx.s.role !== "super") throw forbid();
  if (ctx.method === "POST" && ctx.segs[2] === "seed") return seedDemoOrgs(ctx.url.searchParams.has("i") ? Number(ctx.url.searchParams.get("i")) : undefined);
  if (ctx.method === "POST" && ctx.segs[2] === "clear") return clearDemoOrgs();
  if (ctx.method === "PUT") {
    await q("UPDATE orgs SET active=$2 WHERE id=$1", [ID(ctx.segs[2]), ctx.body.active !== false]);
    return { ok: true };
  }
  return q(`SELECT o.id,o.name,o.mode,o.agent_mode,o.active,o.demo,o.created_at,
      (SELECT count(*)::int FROM users u WHERE u.org_id=o.id AND u.active) AS users,
      (SELECT count(*)::int FROM branches b WHERE b.org_id=o.id) AS branches,
      (SELECT count(*)::int FROM customers c WHERE c.org_id=o.id) AS customers,
      (SELECT count(*)::int FROM loans l WHERE l.org_id=o.id) AS loans,
      (SELECT username FROM users u WHERE u.org_id=o.id AND u.role='owner' ORDER BY id LIMIT 1) AS owner_user
    FROM orgs o ORDER BY o.id DESC`);
}

export async function handle(method: string, segs: string[], url: URL, body: any, s: Session | null) {
  await ensureSchema();
  const ctx: Ctx = { s, segs, url, body: body || {}, method };
  const [a, b] = segs;
  switch (a) {
    case "auth":
      if (b === "register" && method === "POST") return register(ctx);
      if (b === "login" && method === "POST") return login(ctx);
      if (b === "logout") { await clearSession(); return { ok: true }; }
      break;
    case "me": return me(ctx);
    case "org": if (method === "PUT") return orgPut(ctx); break;
    case "branches": return branches(ctx);
    case "users": return users(ctx);
    case "customers": return customers(ctx);
    case "loans": return loans(ctx);
    case "payments": return payments(ctx);
    case "collect": return collect(ctx);
    case "supervise": return supervise(ctx);
    case "dashboard": return dashboard(ctx);
    case "holidays": return holidays(ctx);
    case "seed": {
      const sess = need(s);
      if (sess.role !== "owner") throw forbid();
      return seedDemo(sess);
    }
    case "seed-clear": {
      const sess = need(s);
      if (sess.role !== "owner") throw forbid();
      return clearDemo(sess);
    }
    case "admin": if (b === "orgs") return adminOrgs(ctx); break;
  }
  throw new ApiError(404, "រកមិនឃើញ API");
}
