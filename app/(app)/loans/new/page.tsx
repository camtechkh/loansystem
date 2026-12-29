"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { DEFAULT_LOAN, LoanForm } from "@/components/LoanForm";
import { Field } from "@/components/ui";
import type { LoanParams } from "@/lib/loan";

function Inner() {
  const me = useMe(); const toast = useToast(); const router = useRouter();
  const sp = useSearchParams();
  const { data: custs } = useApi<any[]>("customers");
  const { data: hol } = useApi<any[]>("holidays");
  const [cid, setCid] = useState(+(sp.get("customer") || 0));
  const [agent, setAgent] = useState<number | null>(null);
  const [p, setP] = useState<LoanParams>(DEFAULT_LOAN);
  const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [filter, setFilter] = useState("");
  const holidays = useMemo(() => (hol || []).map((h) => h.hdate), [hol]);
  const list = (custs || []).filter((c) => !filter || c.name.includes(filter) || (c.phone || "").includes(filter));
  const cu = (custs || []).find((c) => c.id === cid);
  useEffect(() => { if (cu) setAgent(cu.agent_id); }, [cid]); // eslint-disable-line
  const canAgent = me.org?.agent_mode === "agents" && me.user.role !== "agent";

  async function save() {
    if (!cid) return toast("សូមជ្រើសរើសអតិថិជន", true);
    setBusy(true);
    try {
      const r = await api("loans", { body: { ...p, customer_id: cid, note, ...(canAgent ? { agent_id: agent } : {}) } });
      toast("បានបង្កើតកម្ចី"); router.push(`/loans/${r.id}`);
    } catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  return (
    <div className="grid" style={{ gap: 16, maxWidth: 1000 }}>
      <div className="card">
        <h2>១. អតិថិជន</h2>
        <div className="form">
          <Field label="ស្វែងរកអតិថិជន"><input className="inp" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="ឈ្មោះ ឬលេខទូរស័ព្ទ" /></Field>
          <Field label="ជ្រើសរើសអតិថិជន *">
            <select className="inp" value={cid} onChange={(e) => setCid(+e.target.value)}>
              <option value={0}>— ជ្រើសរើស —</option>
              {list.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ""}</option>)}
            </select>
          </Field>
          {canAgent && <Field label="ភ្នាក់ងារប្រមូល"><select className="inp" value={agent || 0} onChange={(e) => setAgent(+e.target.value || null)}><option value={0}>— មិនកំណត់ —</option>{me.agents.filter((a) => !cu?.branch_id || a.branch_id === cu.branch_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
        </div>
        {custs && !custs.length && <div className="muted-box" style={{ marginTop: 10 }}>មិនទាន់មានអតិថិជន — សូមបន្ថែមអតិថិជនជាមុននៅទំព័រ "អតិថិជន"។</div>}
      </div>
      <div className="card">
        <h2>២. ព័ត៌មានកម្ចី</h2>
        <LoanForm value={p} onChange={setP} holidays={holidays} />
        <div className="form" style={{ marginTop: 12 }}><Field label="កំណត់ចំណាំ" full><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>
      </div>
      <div className="bar"><button className="btn" onClick={() => router.back()}>បោះបង់</button><button className="btn p" disabled={busy} onClick={save}>{busy ? "…" : "រក្សាទុកកម្ចី"}</button></div>
    </div>
  );
}
export default function NewLoan() { return <Suspense fallback={<div className="empty">កំពុងផ្ទុក…</div>}><Inner /></Suspense>; }
