"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { qs, useApi, useMe } from "@/lib/client";
import { OrgFilters, ReportTable, StatusBadge } from "@/components/ui";
import { FREQS, STATUS_LABEL, fdate, lab, money, rateText } from "@/lib/util";

function Inner() {
  const me = useMe();
  const sp = useSearchParams();
  const customer = +(sp.get("customer") || 0);
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0);
  const [status, setStatus] = useState(sp.get("status") || ""); const [cur, setCur] = useState(""); const [q, setQ] = useState("");
  const { data, loading } = useApi<any[]>("loans" + qs({ branch, agent, customer }));
  const rows = (data || []).filter((l) => (!status || l.status === status || (status === "active" && !l.closed)) && (!cur || l.params.currency === cur) && (!q || l.customer_name.includes(q) || l.code.includes(q)));
  const showAgent = me.org?.agent_mode === "agents";
  const showBranch = me.org?.mode === "multi";
  const single = cur || (new Set(rows.map((r) => r.params.currency)).size === 1 ? rows[0]?.params.currency : "");
  return (
    <div>
      <div className="bar">
        <input className="inp" style={{ width: 220 }} placeholder="🔍 ស្វែងរកឈ្មោះ/លេខកម្ចី" value={q} onChange={(e) => setQ(e.target.value)} />
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">គ្រប់ស្ថានភាព</option><option value="active">កំពុងដំណើរការ</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="">គ្រប់រូបិយប័ណ្ណ</option><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
        <span className="grow" />
        <Link className="btn p" href={"/loans/new" + (customer ? `?customer=${customer}` : "")}>＋ កម្ចីថ្មី</Link>
      </div>
      {loading && !data ? <div className="empty">កំពុងផ្ទុក…</div> : (
        <ReportTable name="បញ្ជីកម្ចី" title="បញ្ជីកម្ចីអតិថិជន" sub={`សរុប ${rows.length} កម្ចី`} rows={rows} landscape
          cols={[
            { key: "no", label: "ល.រ", align: "c", render: (_r, i) => i + 1, text: (_r, i) => i + 1 },
            { key: "code", label: "លេខកម្ចី", render: (r) => <Link href={`/loans/${r.id}`}>{r.code}</Link>, text: (r) => r.code },
            { key: "cu", label: "អតិថិជន", render: (r) => <b>{r.customer_name}</b>, text: (r) => r.customer_name },
            ...(showBranch ? [{ key: "br", label: "សាខា", text: (r: any) => r.branch_name }] : []),
            ...(showAgent ? [{ key: "ag", label: "ភ្នាក់ងារ", text: (r: any) => r.agent_name || "—" }] : []),
            { key: "amt", label: "ប្រាក់កម្ចី", align: "r", render: (r) => money(r.params.principal, r.params.currency), text: (r) => r.params.principal, sum: single ? (r) => r.params.principal : undefined, fmt: (n) => money(n, single) },
            { key: "rate", label: "អត្រា", text: (r) => rateText(r.params.rate, r.params.rateType, r.params.currency) },
            { key: "term", label: "រយៈពេល", text: (r) => `${r.params.term} ${r.params.termUnit === "day" ? "ថ្ងៃ" : "ខែ"} / ${lab(FREQS, r.params.freq)}` },
            { key: "start", label: "ថ្ងៃខ្ចី", render: (r) => fdate(r.params.start), text: (r) => fdate(r.params.start) },
            { key: "paid", label: "បានបង់", align: "c", text: (r) => `${r.paidCount}/${r.count}` },
            { key: "next", label: "ថ្ងៃបង់បន្ទាប់", render: (r) => (r.closed ? "—" : fdate(r.nextDate)), text: (r) => (r.closed ? "" : fdate(r.nextDate)) },
            { key: "rem", label: "នៅខ្វះ", align: "r", render: (r) => money(r.remaining, r.params.currency), text: (r) => r.remaining, sum: single ? (r) => r.remaining : undefined, fmt: (n) => money(n, single) },
            { key: "st", label: "ស្ថានភាព", render: (r) => <StatusBadge s={r.status} days={r.overdueDays} />, text: (r) => STATUS_LABEL[r.status] + (r.status === "overdue" ? ` ${r.overdueDays} ថ្ងៃ` : "") },
          ]}
          footerNote={!single && rows.length ? <span className="mut">* សូមជ្រើសរូបិយប័ណ្ណម្យ៉ាង ដើម្បីបង្ហាញចំនួនសរុប</span> : null}
        />
      )}
    </div>
  );
}
export default function Loans() { return <Suspense fallback={<div className="empty">កំពុងផ្ទុក…</div>}><Inner /></Suspense>; }
