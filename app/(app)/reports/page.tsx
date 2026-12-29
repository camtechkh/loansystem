"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { qs, useApi, useMe } from "@/lib/client";
import { OrgFilters, ReportTable, StatusBadge } from "@/components/ui";
import { KH_MONTHS, STATUS_LABEL, curName, fdate, kd, money, num, todayKH } from "@/lib/util";

const TABS = [
  ["plan", "ផែនការប្រមូលតាមភ្នាក់ងារ"], ["late", "អតិថិជនហួសកំណត់"], ["group", "សរុបខ្ចី/សង តាមក្រុម"],
  ["sup", "ត្រួតពិនិត្យសាខា/ភ្នាក់ងារ"], ["pl", "ចំណេញ - ខាតបង់"], ["close", "បិទបញ្ជីប្រចាំខែ"], ["port", "ស្ថានភាពកម្ចី"],
];
const T = (a: any) => a.principal + a.interest + a.fee;

export default function Reports() {
  const sp = useSearchParams();
  const [tab, setTab] = useState(sp.get("tab") || "plan");
  useEffect(() => { setTab(sp.get("tab") || "plan"); }, [sp]);
  return (
    <div>
      <div className="tabs hide-print">{TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === "plan" && <Plan late={false} />}
      {tab === "late" && <Plan late />}
      {tab === "group" && <Group />}
      {tab === "sup" && <Supervise />}
      {tab === "pl" && <IncomeStatement />}
      {tab === "close" && <Closing />}
      {tab === "port" && <Portfolio />}
    </div>
  );
}

/** ផែនការប្រមូល (ដល់កំណត់) ឬ អតិថិជនហួសកំណត់ */
function Plan({ late }: { late: boolean }) {
  const me = useMe();
  const [date, setDate] = useState(todayKH()); const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0); const [cur, setCur] = useState("USD");
  const { data, loading } = useApi<any[]>("loans" + qs({ asOf: date, branch, agent }));
  const showAgent = me.org?.agent_mode === "agents";
  const rows = useMemo(() => (data || [])
    .filter((l) => !l.closed && l.params.currency === cur && (late ? l.overdueCount > 0 : l.dueNow.count > 0))
    .map((l) => ({ ...l, amt: late ? l.late : l.dueNow }))
    .sort((a, b) => (a.agent_name || "").localeCompare(b.agent_name || "") || (late ? b.overdueDays - a.overdueDays : a.customer_name.localeCompare(b.customer_name))), [data, cur, late]);
  const byAgent: Record<string, number> = {};
  rows.forEach((r) => { const k = r.agent_name || "មិនកំណត់"; byAgent[k] = (byAgent[k] || 0) + T(r.amt); });
  return (
    <div>
      <div className="bar">
        <label className="mut">{late ? "គិតដល់ថ្ងៃ" : "ថ្ងៃប្រមូល"} <input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
      </div>
      {loading && !data ? <div className="empty">កំពុងផ្ទុក…</div> : (
        <ReportTable name={late ? "អតិថិជនហួសកំណត់" : "ផែនការប្រមូល"} title={late ? "របាយការណ៍អតិថិជនហួសកំណត់បង់ប្រាក់" : "ផែនការប្រមូលប្រាក់តាមភ្នាក់ងារ"}
          sub={`${late ? "គិតដល់ថ្ងៃ" : "ថ្ងៃប្រមូល"} ${fdate(date)} · រូបិយប័ណ្ណ ${curName(cur)}${agent ? " · ភ្នាក់ងារ " + (me.agents.find((a) => a.id === agent)?.name || "") : ""}`}
          rows={rows} landscape
          cols={[
            { key: "no", label: "ល.រ", align: "c", render: (_r, i) => i + 1, text: (_r, i) => i + 1 },
            ...(showAgent ? [{ key: "ag", label: "ភ្នាក់ងារ", text: (r: any) => r.agent_name || "—" }] : []),
            { key: "cu", label: "អតិថិជន", render: (r) => <Link href={`/loans/${r.id}`}>{r.customer_name}</Link>, text: (r) => r.customer_name },
            { key: "ph", label: "ទូរស័ព្ទ", text: (r) => r.customer_phone },
            { key: "n", label: late ? "គ្រាហួស" : "គ្រា", align: "c", text: (r) => r.amt.count },
            ...(late ? [{ key: "d", label: "ហួសថ្ងៃ", align: "c" as const, render: (r: any) => <span className="badge red">{r.overdueDays}</span>, text: (r: any) => r.overdueDays }] : []),
            { key: "p", label: "ប្រាក់ដើម", align: "r", render: (r) => num(r.amt.principal, cur), text: (r) => r.amt.principal, sum: (r) => r.amt.principal, fmt: (n) => num(n, cur) },
            { key: "i", label: "ការប្រាក់", align: "r", render: (r) => num(r.amt.interest, cur), text: (r) => r.amt.interest, sum: (r) => r.amt.interest, fmt: (n) => num(n, cur) },
            { key: "f", label: "ថ្លៃសេវា", align: "r", render: (r) => num(r.amt.fee, cur), text: (r) => r.amt.fee, sum: (r) => r.amt.fee, fmt: (n) => num(n, cur) },
            { key: "t", label: "សរុប", align: "r", render: (r) => <b>{money(T(r.amt), cur)}</b>, text: (r) => T(r.amt), sum: (r) => T(r.amt), fmt: (n) => money(n, cur) },
            { key: "sig", label: "សម្គាល់", render: () => <span style={{ display: "inline-block", width: 70 }} />, text: () => "" },
          ]}
          empty={late ? "គ្មានអតិថិជនហួសកំណត់ 🎉" : "គ្មានអតិថិជនត្រូវប្រមូល"}
          footerNote={showAgent && Object.keys(byAgent).length ? <div><b>សរុបតាមភ្នាក់ងារ៖</b> {Object.entries(byAgent).map(([k, v]) => <span key={k} style={{ marginRight: 16 }}>{k}: {money(v, cur)}</span>)}</div> : null}
        />
      )}
    </div>
  );
}

/** សរុបតាមក្រុម */
function Group() {
  const me = useMe();
  const t = todayKH();
  const [from, setFrom] = useState(t.slice(0, 8) + "01"); const [to, setTo] = useState(t);
  const [by, setBy] = useState(me.org?.mode === "multi" && me.user.role === "owner" ? "branch" : me.org?.agent_mode === "agents" ? "agent" : "month");
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0); const [cur, setCur] = useState("USD");
  const { data: loans } = useApi<any[]>("loans" + qs({ branch, agent }));
  const { data: pays } = useApi<any[]>("payments" + qs({ from, to, branch, agent }));
  const rows = useMemo(() => {
    const m = new Map<string, any>();
    const key = (o: any, date?: string) => by === "branch" ? (o.branch_name || "—") : by === "agent" ? (o.agent_name || "មិនកំណត់") : by === "day" ? date! : (date || "").slice(0, 7);
    const get = (k: string) => { if (!m.has(k)) m.set(k, { k, n: 0, out: 0, pp: 0, pi: 0, pf: 0, bal: 0, late: 0, active: 0 }); return m.get(k); };
    for (const l of loans || []) {
      if (l.params.currency !== cur) continue;
      if (l.params.start >= from && l.params.start <= to) { const r = get(key(l, l.params.start)); r.n++; r.out += l.params.principal; }
      if ((by === "branch" || by === "agent") && !l.closed) { const r = get(key(l)); r.bal += l.principalLeft; r.late += l.late.principal + l.late.interest + l.late.fee; r.active++; }
    }
    for (const p of pays || []) {
      if (p.currency !== cur) continue;
      const r = get(key(p, p.pay_date)); r.pp += p.principal; r.pi += p.interest; r.pf += p.fee;
    }
    return [...m.values()].sort((a, b) => a.k.localeCompare(b.k));
  }, [loans, pays, by, cur, from, to]);
  const grp = by === "branch" || by === "agent";
  return (
    <div>
      <div className="bar">
        <label className="mut">ពី <input className="inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="mut">ដល់ <input className="inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <select className="inp" value={by} onChange={(e) => setBy(e.target.value)}>
          {me.org?.mode === "multi" && <option value="branch">តាមសាខា</option>}
          {me.org?.agent_mode === "agents" && <option value="agent">តាមភ្នាក់ងារ</option>}
          <option value="day">តាមថ្ងៃ</option><option value="month">តាមខែ</option>
        </select>
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
      </div>
      <ReportTable name="សរុបខ្ចីសង" title="របាយការណ៍សរុបខ្ចី / សងប្រាក់" sub={`ពី ${fdate(from)} ដល់ ${fdate(to)} · ${curName(cur)}`} rows={rows} landscape
        cols={[
          { key: "k", label: by === "branch" ? "សាខា" : by === "agent" ? "ភ្នាក់ងារ" : by === "day" ? "ថ្ងៃ" : "ខែ", render: (r) => <b>{by === "day" ? fdate(r.k) : r.k}</b>, text: (r) => (by === "day" ? fdate(r.k) : r.k) },
          { key: "n", label: "កម្ចីថ្មី (ចំនួន)", align: "c", text: (r) => r.n, sum: (r) => r.n, fmt: (n) => String(n) },
          { key: "out", label: "ប្រាក់ចេញ (ខ្ចី)", align: "r", render: (r) => num(r.out, cur), text: (r) => r.out, sum: (r) => r.out, fmt: (n) => num(n, cur) },
          { key: "pp", label: "ប្រាក់ដើមទទួលបាន", align: "r", render: (r) => num(r.pp, cur), text: (r) => r.pp, sum: (r) => r.pp, fmt: (n) => num(n, cur) },
          { key: "pi", label: "ការប្រាក់ទទួលបាន", align: "r", render: (r) => num(r.pi, cur), text: (r) => r.pi, sum: (r) => r.pi, fmt: (n) => num(n, cur) },
          { key: "pf", label: "ថ្លៃសេវាទទួលបាន", align: "r", render: (r) => num(r.pf, cur), text: (r) => r.pf, sum: (r) => r.pf, fmt: (n) => num(n, cur) },
          { key: "in", label: "ប្រាក់ចូលសរុប", align: "r", render: (r) => <b>{num(r.pp + r.pi + r.pf, cur)}</b>, text: (r) => r.pp + r.pi + r.pf, sum: (r) => r.pp + r.pi + r.pf, fmt: (n) => num(n, cur) },
          { key: "net", label: "ចូល − ចេញ", align: "r", render: (r) => { const v = r.pp + r.pi + r.pf - r.out; return <span style={{ color: v < 0 ? "var(--red)" : "var(--green)" }}>{num(v, cur)}</span>; }, text: (r) => r.pp + r.pi + r.pf - r.out, sum: (r) => r.pp + r.pi + r.pf - r.out, fmt: (n) => num(n, cur) },
          ...(grp ? [
            { key: "bal", label: "ប្រាក់ដើមនៅខាងក្រៅ", align: "r" as const, render: (r: any) => num(r.bal, cur), text: (r: any) => r.bal, sum: (r: any) => r.bal, fmt: (n: number) => num(n, cur) },
            { key: "late", label: "ជំពាក់ហួសកំណត់", align: "r" as const, render: (r: any) => num(r.late, cur), text: (r: any) => r.late, sum: (r: any) => r.late, fmt: (n: number) => num(n, cur) },
          ] : []),
        ]}
        footerNote={<span className="mut">* ប្រាក់ចេញ = ប្រាក់កម្ចីដែលបានផ្ដល់ក្នុងកំឡុងពេល · ប្រាក់ចូល = ប្រាក់ប្រមូលបានក្នុងកំឡុងពេល{grp ? " · ប្រាក់ដើមនៅខាងក្រៅ និងជំពាក់ គិតដល់ថ្ងៃនេះ" : ""}</span>}
      />
    </div>
  );
}

/** បិទបញ្ជីប្រចាំខែ */
function Closing() {
  const me = useMe();
  const [month, setMonth] = useState(todayKH().slice(0, 7));
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0);
  const from = month + "-01", to = month + "-31";
  const { data: loans } = useApi<any[]>("loans" + qs({ branch, agent }));
  const { data: pays } = useApi<any[]>("payments" + qs({ from, to, branch, agent }));
  const rows = useMemo(() => ["USD", "KHR"].map((c) => {
    const ps = (pays || []).filter((p) => p.currency === c);
    const ls = (loans || []).filter((l) => l.params.currency === c && l.params.start.startsWith(month));
    const sum = (f: (p: any) => number) => ps.reduce((a, p) => a + f(p), 0);
    return {
      c, n: ls.length, out: ls.reduce((a, l) => a + l.params.principal, 0), pp: sum((p) => p.principal), pi: sum((p) => p.interest), pf: sum((p) => p.fee),
      disc: sum((p) => p.discount), cnt: ps.length,
    };
  }).filter((r) => r.n || r.cnt), [loans, pays, month]);
  const [y, m] = month.split("-").map(Number);
  return (
    <div>
      <div className="bar">
        <label className="mut">ខែ <input className="inp" type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
      </div>
      <ReportTable name="បិទបញ្ជីប្រចាំខែ" title={`របាយការណ៍បិទបញ្ជីប្រចាំខែ ${KH_MONTHS[m - 1]} ${kd(y)}`} rows={rows} landscape
        cols={[
          { key: "c", label: "រូបិយប័ណ្ណ", render: (r) => <b>{curName(r.c)} ({r.c})</b>, text: (r) => curName(r.c) },
          { key: "n", label: "កម្ចីថ្មី", align: "c", text: (r) => r.n },
          { key: "out", label: "ប្រាក់ចេញ (ខ្ចី)", align: "r", render: (r) => money(r.out, r.c), text: (r) => r.out },
          { key: "pp", label: "ប្រាក់ដើមត្រឡប់មកវិញ", align: "r", render: (r) => money(r.pp, r.c), text: (r) => r.pp },
          { key: "pi", label: "ចំណូលការប្រាក់", align: "r", render: (r) => money(r.pi, r.c), text: (r) => r.pi },
          { key: "pf", label: "ចំណូលថ្លៃសេវា", align: "r", render: (r) => money(r.pf, r.c), text: (r) => r.pf },
          { key: "inc", label: "ចំណូលសរុប (ការប្រាក់+សេវា)", align: "r", render: (r) => <b>{money(r.pi + r.pf, r.c)}</b>, text: (r) => r.pi + r.pf },
          { key: "in", label: "ប្រាក់ចូលសរុប", align: "r", render: (r) => money(r.pp + r.pi + r.pf, r.c), text: (r) => r.pp + r.pi + r.pf },
          { key: "net", label: "ចូល − ចេញ", align: "r", render: (r) => { const v = r.pp + r.pi + r.pf - r.out; return <b style={{ color: v < 0 ? "var(--red)" : "var(--green)" }}>{money(v, r.c)}</b>; }, text: (r) => r.pp + r.pi + r.pf - r.out },
          { key: "disc", label: "បញ្ចុះតម្លៃ", align: "r", render: (r) => money(r.disc, r.c), text: (r) => r.disc },
        ]}
        footerNote={<span className="mut">* ចំណូលសរុប = ការប្រាក់ + ថ្លៃសេវាដែលបានប្រមូលក្នុងខែ។ ប្រាក់ចូល − ចេញ = ប្រាក់ប្រមូលបានសរុប ដកប្រាក់កម្ចីថ្មីដែលបានផ្ដល់ក្នុងខែ។</span>}
      />
    </div>
  );
}

/** ស្ថានភាពកម្ចីទាំងអស់ */
function Portfolio() {
  const me = useMe();
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0);
  const { data } = useApi<any[]>("loans" + qs({ branch, agent }));
  const rows = useMemo(() => {
    const m = new Map<string, any>();
    for (const l of data || []) {
      const k = l.status + "|" + l.params.currency;
      if (!m.has(k)) m.set(k, { s: l.status, c: l.params.currency, n: 0, p: 0, bal: 0, rem: 0 });
      const r = m.get(k); r.n++; r.p += l.params.principal; r.bal += l.principalLeft; r.rem += l.remaining;
    }
    return [...m.values()].sort((a, b) => a.c.localeCompare(b.c) || Object.keys(STATUS_LABEL).indexOf(a.s) - Object.keys(STATUS_LABEL).indexOf(b.s));
  }, [data]);
  const custs = new Set((data || []).map((l) => l.customer_id)).size;
  const male = 0; void male; void me;
  return (
    <div>
      <div className="bar"><OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} /></div>
      <ReportTable name="ស្ថានភាពកម្ចី" title="របាយការណ៍ស្ថានភាពកម្ចីទាំងអស់ (Portfolio)" sub={`អតិថិជនមានកម្ចី ${custs} នាក់ · កម្ចីសរុប ${(data || []).length}`} rows={rows}
        cols={[
          { key: "c", label: "រូបិយប័ណ្ណ", text: (r) => curName(r.c) },
          { key: "s", label: "ស្ថានភាព", render: (r) => <StatusBadge s={r.s} />, text: (r) => STATUS_LABEL[r.s] },
          { key: "n", label: "ចំនួនកម្ចី", align: "c", text: (r) => r.n },
          { key: "p", label: "ប្រាក់កម្ចីសរុប", align: "r", render: (r) => money(r.p, r.c), text: (r) => r.p },
          { key: "b", label: "ប្រាក់ដើមនៅសល់", align: "r", render: (r) => money(r.bal, r.c), text: (r) => r.bal },
          { key: "r", label: "ចំនួននៅខ្វះសរុប", align: "r", render: (r) => money(r.rem, r.c), text: (r) => r.rem },
        ]}
      />
    </div>
  );
}


/** ត្រួតពិនិត្យតាមសាខា/ភ្នាក់ងារ៖ ត្រូវប្រមូលតាមតារាង ធៀបប្រមូលបានជាក់ស្ដែង ហួសកំណត់ */
function Supervise() {
  const me = useMe();
  const t = todayKH();
  const multi = me.org?.mode === "multi" && me.user.role === "owner";
  const hasAgents = me.org?.agent_mode === "agents" && me.user.role !== "agent";
  const [from, setFrom] = useState(t.slice(0, 8) + "01"); const [to, setTo] = useState(t);
  const [by, setBy] = useState(multi ? "branch" : "agent");
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0); const [cur, setCur] = useState("USD");
  const [only, setOnly] = useState("");
  const { data } = useApi<{ loans: any[] }>("supervise" + qs({ from, to, branch, agent }));
  const loans = useMemo(() => (data?.loans || []).filter((l) => l.currency === cur), [data, cur]);
  const gk = (l: any) => (by === "branch" ? l.branch_name || "—" : l.agent_name || "មិនកំណត់");
  const rows = useMemo(() => {
    const m = new Map<string, any>();
    for (const l of loans) {
      const k = gk(l);
      if (!m.has(k)) m.set(k, { k, cus: new Set(), loans: 0, active: 0, out: 0, planned: 0, collected: 0, pays: 0, late: 0, lateLoans: 0 });
      const r = m.get(k);
      r.cus.add(l.customer_id); r.loans++;
      if (!l.closed) { r.active++; r.out += l.principalLeft; r.late += l.lateAmount; if (l.lateCount > 0) r.lateLoans++; }
      r.planned += l.planned; r.collected += l.collected; r.pays += l.payCount;
    }
    return [...m.values()].map((r) => ({ ...r, cus: r.cus.size, rate: r.planned > 0 ? (r.collected / r.planned) * 100 : 0 })).sort((a, b) => a.k.localeCompare(b.k));
  }, [loans, by]);
  const detail = useMemo(() => loans.filter((l) => !only || gk(l) === only).sort((a, b) => b.lateDays - a.lateDays), [loans, only, by]);
  const pct = (n: number) => n.toFixed(1) + "%";
  return (
    <div>
      <div className="bar">
        <label className="mut">ពី <input className="inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="mut">ដល់ <input className="inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        {(multi || hasAgents) && (
          <select className="inp" value={by} onChange={(e) => { setBy(e.target.value); setOnly(""); }}>
            {multi && <option value="branch">តាមសាខា</option>}
            {hasAgents && <option value="agent">តាមភ្នាក់ងារ/បុគ្គលិក</option>}
          </select>
        )}
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
      </div>
      <ReportTable name="ត្រួតពិនិត្យ" title={`របាយការណ៍ត្រួតពិនិត្យ${by === "branch" ? "តាមសាខា" : "តាមភ្នាក់ងារ"}`}
        sub={`ពី ${fdate(from)} ដល់ ${fdate(to)} · ${curName(cur)}`} rows={rows} landscape
        cols={[
          { key: "k", label: by === "branch" ? "សាខា" : "ភ្នាក់ងារ", render: (r) => <a href="#" onClick={(e) => { e.preventDefault(); setOnly(only === r.k ? "" : r.k); }}><b>{r.k}</b></a>, text: (r) => r.k },
          { key: "cus", label: "អតិថិជន", align: "c", text: (r) => r.cus, sum: (r) => r.cus, fmt: (n) => String(n) },
          { key: "act", label: "កម្ចីកំពុងដំណើរការ", align: "c", text: (r) => r.active, sum: (r) => r.active, fmt: (n) => String(n) },
          { key: "out", label: "ប្រាក់ដើមនៅខាងក្រៅ", align: "r", render: (r) => num(r.out, cur), text: (r) => r.out, sum: (r) => r.out, fmt: (n) => num(n, cur) },
          { key: "pl", label: "ត្រូវប្រមូលតាមតារាង", align: "r", render: (r) => num(r.planned, cur), text: (r) => r.planned, sum: (r) => r.planned, fmt: (n) => num(n, cur) },
          { key: "co", label: "ប្រមូលបានជាក់ស្ដែង", align: "r", render: (r) => <b>{num(r.collected, cur)}</b>, text: (r) => r.collected, sum: (r) => r.collected, fmt: (n) => num(n, cur) },
          { key: "rt", label: "អត្រាប្រមូល", align: "c", render: (r) => <span className={"badge " + (r.rate >= 90 ? "green" : r.rate >= 60 ? "yellow" : "red")}>{pct(r.rate)}</span>, text: (r) => pct(r.rate) },
          { key: "lt", label: "កម្ចីហួសកំណត់", align: "c", text: (r) => r.lateLoans, sum: (r) => r.lateLoans, fmt: (n) => String(n) },
          { key: "la", label: "ទឹកប្រាក់ហួសកំណត់", align: "r", render: (r) => <span style={{ color: r.late > 0 ? "var(--red)" : undefined }}>{num(r.late, cur)}</span>, text: (r) => r.late, sum: (r) => r.late, fmt: (n) => num(n, cur) },
        ]}
        empty="គ្មានទិន្នន័យ" />
      <div style={{ height: 18 }} />
      <ReportTable name="ត្រួតពិនិត្យលម្អិត" title={`ស្ថានភាពអតិថិជនលម្អិត${only ? " — " + only : ""}`}
        sub={`ពី ${fdate(from)} ដល់ ${fdate(to)} · ${curName(cur)}${only ? "" : " (ចុចឈ្មោះក្រុមខាងលើដើម្បីច្រោះ)"}`} rows={detail} landscape
        cols={[
          { key: "no", label: "ល.រ", align: "c", render: (_r, i) => i + 1, text: (_r, i) => i + 1 },
          { key: "g", label: by === "branch" ? "សាខា" : "ភ្នាក់ងារ", text: (r) => gk(r) },
          { key: "cu", label: "អតិថិជន", render: (r) => <Link href={`/loans/${r.id}`}>{r.customer_name}</Link>, text: (r) => r.customer_name },
          { key: "ph", label: "ទូរស័ព្ទ", text: (r) => r.customer_phone },
          { key: "st", label: "ស្ថានភាព", render: (r) => <StatusBadge s={r.status} />, text: (r) => (STATUS_LABEL as any)[r.status] || r.status },
          { key: "pl", label: "ត្រូវប្រមូល", align: "r", render: (r) => num(r.planned, cur), text: (r) => r.planned, sum: (r) => r.planned, fmt: (n) => num(n, cur) },
          { key: "co", label: "ប្រមូលបាន", align: "r", render: (r) => num(r.collected, cur), text: (r) => r.collected, sum: (r) => r.collected, fmt: (n) => num(n, cur) },
          { key: "lp", label: "បង់ចុងក្រោយ", align: "c", render: (r) => (r.lastPay ? fdate(r.lastPay) : "—"), text: (r) => (r.lastPay ? fdate(r.lastPay) : "") },
          { key: "ld", label: "ហួសថ្ងៃ", align: "c", render: (r) => (r.lateDays > 0 ? <span className="badge red">{r.lateDays}</span> : "—"), text: (r) => r.lateDays },
          { key: "la", label: "ទឹកប្រាក់ហួស", align: "r", render: (r) => num(r.lateAmount, cur), text: (r) => r.lateAmount, sum: (r) => r.lateAmount, fmt: (n) => num(n, cur) },
        ]}
        empty="គ្មានទិន្នន័យ" />
    </div>
  );
}


/** របាយការណ៍ចំណេញ - ខាតបង់ (Income Statement) */
function IncomeStatement() {
  const me = useMe();
  const t = todayKH();
  const [from, setFrom] = useState(t.slice(0, 8) + "01"); const [to, setTo] = useState(t);
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0); const [cur, setCur] = useState("USD");
  const { data } = useApi<any>("income-statement" + qs({ from, to, branch }));
  const v = useMemo(() => {
    const pays = (data?.pays || []).filter((r: any) => r.currency === cur);
    const oth = (data?.other || []).filter((r: any) => r.currency === cur);
    const sum = (a: any[], k: string) => a.reduce((x, r) => x + (r[k] || 0), 0);
    const incCat = new Map<string, number>(), expCat = new Map<string, number>();
    for (const r of oth) { const m = r.kind === "income" ? incCat : expCat; m.set(r.category || "ផ្សេងៗ", (m.get(r.category || "ផ្សេងៗ") || 0) + r.amt); }
    const interest = sum(pays, "it"), fee = sum(pays, "fe"), disc = sum(pays, "di"), princ = sum(pays, "pr");
    const otherInc = [...incCat.values()].reduce((a, b) => a + b, 0), otherExp = [...expCat.values()].reduce((a, b) => a + b, 0);
    const income = interest + fee + otherInc;
    const net = income - disc - otherExp;
    const dis = (data?.disb || []).find((r: any) => r.currency === cur);
    // តាមខែ
    const months = new Map<string, { inc: number; exp: number }>();
    for (const r of pays) { const m = months.get(r.m) || { inc: 0, exp: 0 }; m.inc += r.it + r.fe; m.exp += r.di; months.set(r.m, m); }
    for (const r of oth) { const m = months.get(r.m) || { inc: 0, exp: 0 }; if (r.kind === "income") m.inc += r.amt; else m.exp += r.amt; months.set(r.m, m); }
    return { interest, fee, disc, princ, otherInc, otherExp, income, net, incCat, expCat, disb: dis?.amt || 0, disbN: dis?.n || 0, months: [...months.entries()].sort() };
  }, [data, cur]);
  const row = (label: string, val: number, bold = false, color?: string) => (
    <div className={"stat-row" + (bold ? " tot" : "")}><span>{label}</span><span style={{ color, fontVariantNumeric: "tabular-nums" }}>{money(val, cur)}</span></div>
  );
  return (
    <div>
      <div className="bar">
        <label className="mut">ពី <input className="inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="mut">ដល់ <input className="inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
      </div>
      <ReportTable name="ចំណេញខាត" title="របាយការណ៍ចំណេញ - ខាតបង់" sub={`ពី ${fdate(from)} ដល់ ${fdate(to)} · ${curName(cur)}`}
        rows={[
          { k: "ចំណូលពីកម្ចី", h: 1 }, { k: "ការប្រាក់ទទួលបាន", v: v.interest }, { k: "ថ្លៃសេវា (រដ្ឋបាល/ប្រមូល)", v: v.fee },
          { k: "ចំណូលផ្សេងៗ", v: v.otherInc }, ...[...v.incCat.entries()].map(([k, a]) => ({ k: "   · " + k, v: a, sub: 1 })),
          { k: "ចំណូលសរុប", v: v.income, t: 1 },
          { k: "ចំណាយ", h: 1 }, { k: "ការបញ្ចុះតម្លៃ (បង់ផ្ដាច់)", v: v.disc },
          { k: "ចំណាយប្រតិបត្តិការផ្សេងៗ", v: v.otherExp }, ...[...v.expCat.entries()].map(([k, a]) => ({ k: "   · " + k, v: a, sub: 1 })),
          { k: "ចំណាយសរុប", v: v.disc + v.otherExp, t: 1 },
          { k: "ចំណេញ (ខាត) សុទ្ធ", v: v.net, t: 2 },
          { k: "ព័ត៌មានបន្ថែម", h: 1 },
          { k: `ប្រាក់ដើមបញ្ចេញក្នុងរយៈពេល (${v.disbN} កម្ចី)`, v: v.disb }, { k: "ប្រាក់ដើមត្រឡប់មកវិញ", v: v.princ },
        ]}
        cols={[
          { key: "k", label: "ប្រភេទ", render: (r: any) => (r.h ? <b style={{ color: "var(--pri2)" }}>{r.k}</b> : r.t ? <b>{r.k}</b> : <span style={{ whiteSpace: "pre" }}>{r.k}</span>), text: (r: any) => r.k },
          { key: "v", label: `ចំនួន (${cur})`, align: "r", render: (r: any) => (r.v === undefined ? "" : r.t === 2 ? <b style={{ color: r.v < 0 ? "var(--red)" : "var(--green)" }}>{money(r.v, cur)}</b> : r.t ? <b>{money(r.v, cur)}</b> : money(r.v, cur)), text: (r: any) => (r.v === undefined ? "" : num(r.v, cur)) },
        ]}
        empty="គ្មានទិន្នន័យ" />
      {v.months.length > 1 && (
        <div className="card" style={{ marginTop: 16 }}>
          <h2>ចំណូល ធៀបចំណាយ តាមខែ ({curName(cur)})</h2>
          <div className="tbl-wrap"><table className="t"><thead><tr><th>ខែ</th><th className="r">ចំណូល</th><th className="r">ចំណាយ</th><th className="r">ចំណេញសុទ្ធ</th></tr></thead>
            <tbody>{v.months.map(([m, x]) => <tr key={m}><td>{m}</td><td className="r">{num(x.inc, cur)}</td><td className="r">{num(x.exp, cur)}</td><td className="r" style={{ color: x.inc - x.exp < 0 ? "var(--red)" : "var(--green)" }}>{num(x.inc - x.exp, cur)}</td></tr>)}</tbody></table></div>
        </div>
      )}
    </div>
  );
}
