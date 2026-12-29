"use client";
import Link from "next/link";
import { useState } from "react";
import { qs, useApi, useMe } from "@/lib/client";
import { OrgFilters, ReportTable } from "@/components/ui";
import { PayModal } from "@/components/PayModal";
import { fdate, money, num, todayKH } from "@/lib/util";

export default function Collect() {
  const me = useMe();
  const [date, setDate] = useState(todayKH()); const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0);
  const [cur, setCur] = useState(""); const [pay, setPay] = useState<number | null>(null);
  const { data, loading, reload } = useApi<any>("collect" + qs({ date, branch, agent }));
  const items = ((data?.items || []) as any[]).filter((l) => !cur || l.params.currency === cur)
    .sort((a, b) => (a.agent_name || "").localeCompare(b.agent_name || "") || a.customer_name.localeCompare(b.customer_name));
  const showAgent = me.org?.agent_mode === "agents";
  const tot: Record<string, { n: number; a: number }> = {};
  for (const l of items) { const c = l.params.currency; (tot[c] ||= { n: 0, a: 0 }); tot[c].n++; tot[c].a += l.dueNow.principal + l.dueNow.interest + l.dueNow.fee; }
  const single = Object.keys(tot).length === 1 ? Object.keys(tot)[0] : "";
  const byAgent: Record<string, Record<string, number>> = {};
  if (showAgent) for (const l of items) { const k = l.agent_name || "មិនកំណត់ភ្នាក់ងារ"; (byAgent[k] ||= {}); byAgent[k][l.params.currency] = (byAgent[k][l.params.currency] || 0) + l.dueNow.principal + l.dueNow.interest + l.dueNow.fee; }
  const T = (l: any) => l.dueNow.principal + l.dueNow.interest + l.dueNow.fee;
  return (
    <div>
      <div className="bar">
        <input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="">គ្រប់រូបិយប័ណ្ណ</option><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
        <button className="btn" onClick={() => setDate(todayKH())}>ថ្ងៃនេះ</button>
      </div>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="kpi blue"><div className="l">អតិថិជនត្រូវប្រមូល</div><div className="v">{items.length} នាក់</div><div className="s">ដល់ថ្ងៃ {fdate(date)} (រួមទាំងហួសកំណត់)</div></div>
        {Object.entries(tot).map(([c, t]) => <div className="kpi gold" key={c}><div className="l">ចំនួនត្រូវប្រមូល ({c})</div><div className="v">{money(t.a, c)}</div><div className="s">{t.n} នាក់</div></div>)}
      </div>
      {loading && !data ? <div className="empty">កំពុងផ្ទុក…</div> : (
        <ReportTable name="ផែនការប្រមូលប្រាក់" title="តារាងប្រមូលប្រាក់" sub={`ដល់ថ្ងៃទី ${fdate(date)}${agent ? " · ភ្នាក់ងារ " + (me.agents.find((a) => a.id === agent)?.name || "") : ""}`} rows={items} landscape
          cols={[
            { key: "no", label: "ល.រ", align: "c", render: (_r, i) => i + 1, text: (_r, i) => i + 1 },
            ...(showAgent ? [{ key: "ag", label: "ភ្នាក់ងារ", text: (r: any) => r.agent_name || "—" }] : []),
            { key: "cu", label: "អតិថិជន", render: (r) => <Link href={`/loans/${r.id}`}><b>{r.customer_name}</b></Link>, text: (r) => r.customer_name },
            { key: "ph", label: "ទូរស័ព្ទ", text: (r) => r.customer_phone },
            { key: "code", label: "លេខកម្ចី", text: (r) => r.code },
            { key: "n", label: "គ្រា", align: "c", text: (r) => `${r.nextNo ?? ""}${r.dueNow.count > 1 ? ` (+${r.dueNow.count - 1})` : ""}` },
            { key: "p", label: "ប្រាក់ដើម", align: "r", render: (r) => num(r.dueNow.principal, r.params.currency), text: (r) => r.dueNow.principal, sum: single ? (r) => r.dueNow.principal : undefined, fmt: (n) => num(n, single) },
            { key: "i", label: "ការប្រាក់", align: "r", render: (r) => num(r.dueNow.interest, r.params.currency), text: (r) => r.dueNow.interest, sum: single ? (r) => r.dueNow.interest : undefined, fmt: (n) => num(n, single) },
            { key: "f", label: "ថ្លៃសេវា", align: "r", render: (r) => num(r.dueNow.fee, r.params.currency), text: (r) => r.dueNow.fee, sum: single ? (r) => r.dueNow.fee : undefined, fmt: (n) => num(n, single) },
            { key: "t", label: "សរុបត្រូវបង់", align: "r", render: (r) => <b>{money(T(r), r.params.currency)}</b>, text: (r) => T(r), sum: single ? T : undefined, fmt: (n) => money(n, single) },
            { key: "late", label: "ហួស", align: "c", render: (r) => (r.overdueCount ? <span className="badge red">{r.overdueDays} ថ្ងៃ</span> : <span className="badge blue">ថ្ងៃនេះ</span>), text: (r) => (r.overdueCount ? r.overdueDays + " ថ្ងៃ" : "ថ្ងៃនេះ") },
            { key: "sig", label: "ហត្ថលេខា", render: () => <span style={{ display: "inline-block", width: 80 }} />, text: () => "" },
            { key: "act", label: "", noExport: true, render: (r) => <button className="btn sm g" onClick={() => setPay(r.id)}>ទទួលប្រាក់</button> },
          ]}
          empty="គ្មានអតិថិជនត្រូវប្រមូលក្នុងថ្ងៃនេះ 🎉"
          footerNote={showAgent && Object.keys(byAgent).length > 1 ? (
            <div><b>សរុបតាមភ្នាក់ងារ៖</b> {Object.entries(byAgent).map(([k, v]) => <span key={k} style={{ marginRight: 16 }}>{k}: {Object.entries(v).map(([c, a]) => money(a, c)).join(" + ")}</span>)}</div>
          ) : null}
        />
      )}
      {pay && <PayModal loanId={pay} onClose={() => setPay(null)} onDone={() => { setPay(null); reload(); }} />}
    </div>
  );
}
