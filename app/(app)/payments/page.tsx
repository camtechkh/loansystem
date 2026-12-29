"use client";
import Link from "next/link";
import { useState } from "react";
import { api, qs, useApi, useMe, useToast } from "@/lib/client";
import { OrgFilters, ReportTable } from "@/components/ui";
import { fdate, money, num, todayKH } from "@/lib/util";

export default function Payments() {
  const me = useMe(); const toast = useToast();
  const t = todayKH();
  const [from, setFrom] = useState(t.slice(0, 8) + "01"); const [to, setTo] = useState(t);
  const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0); const [cur, setCur] = useState("");
  const { data, loading, reload } = useApi<any[]>("payments" + qs({ from, to, branch, agent }));
  const rows = (data || []).filter((p) => !cur || p.currency === cur);
  const single = cur || (new Set(rows.map((r) => r.currency)).size === 1 ? rows[0]?.currency : "");
  const sums: Record<string, number> = {};
  rows.forEach((r) => { sums[r.currency] = (sums[r.currency] || 0) + r.principal + r.interest + r.fee; });
  const admin = me.user.role !== "agent";
  const T = (r: any) => r.principal + r.interest + r.fee;
  async function del(id: number) {
    if (!confirm("លុបការបង់ប្រាក់នេះ?")) return;
    try { await api(`payments/${id}`, { method: "DELETE" }); toast("បានលុប"); reload(); } catch (e: any) { toast(e.message, true); }
  }
  return (
    <div>
      <div className="bar">
        <label className="mut">ពី <input className="inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="mut">ដល់ <input className="inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <select className="inp" value={cur} onChange={(e) => setCur(e.target.value)}><option value="">គ្រប់រូបិយប័ណ្ណ</option><option value="USD">ដុល្លារ</option><option value="KHR">រៀល</option></select>
      </div>
      {loading && !data ? <div className="empty">កំពុងផ្ទុក…</div> : (
        <ReportTable name="ប្រវត្តិការបង់ប្រាក់" title="របាយការណ៍ប្រមូលប្រាក់" sub={`ពី ${fdate(from)} ដល់ ${fdate(to)}`} rows={rows} landscape
          cols={[
            { key: "no", label: "ល.រ", align: "c", render: (_r, i) => i + 1, text: (_r, i) => i + 1 },
            { key: "d", label: "ថ្ងៃប្រមូល", render: (r) => fdate(r.pay_date), text: (r) => fdate(r.pay_date) },
            { key: "cu", label: "អតិថិជន", render: (r) => <Link href={`/loans/${r.loan_id}`}>{r.customer_name}</Link>, text: (r) => r.customer_name },
            ...(me.org?.mode === "multi" ? [{ key: "br", label: "សាខា", text: (r: any) => r.branch_name || "" }] : []),
            ...(me.org?.agent_mode === "agents" ? [{ key: "ag", label: "ភ្នាក់ងារ", text: (r: any) => r.agent_name || "—" }] : []),
            { key: "n", label: "គ្រាទី", text: (r) => (r.kind === "payoff" ? "បង់ផ្ដាច់" : (r.inst_nos || []).join(", ")) },
            { key: "p", label: "ប្រាក់ដើម", align: "r", render: (r) => num(r.principal, r.currency), text: (r) => r.principal, sum: single ? (r) => r.principal : undefined, fmt: (n) => num(n, single) },
            { key: "i", label: "ការប្រាក់", align: "r", render: (r) => num(r.interest, r.currency), text: (r) => r.interest, sum: single ? (r) => r.interest : undefined, fmt: (n) => num(n, single) },
            { key: "f", label: "ថ្លៃសេវា", align: "r", render: (r) => num(r.fee, r.currency), text: (r) => r.fee, sum: single ? (r) => r.fee : undefined, fmt: (n) => num(n, single) },
            { key: "t", label: "សរុប", align: "r", render: (r) => <b>{money(T(r), r.currency)}</b>, text: (r) => T(r), sum: single ? T : undefined, fmt: (n) => money(n, single) },
            { key: "rc", label: "អ្នកទទួល", text: (r) => r.receiver },
            { key: "act", label: "", noExport: true, render: (r) => (admin ? <button className="btn sm d" onClick={() => del(r.id)}>លុប</button> : null) },
          ]}
          footerNote={<b>សរុប៖ {Object.entries(sums).map(([c, a]) => money(a, c)).join("  +  ") || "—"}</b>}
        />
      )}
    </div>
  );
}
