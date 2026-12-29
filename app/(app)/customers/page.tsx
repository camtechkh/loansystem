"use client";
import Link from "next/link";
import { useState } from "react";
import { api, qs, useApi, useMe, useToast } from "@/lib/client";
import { Avatar, Field, Modal, OrgFilters, PhotoInput, ReportTable } from "@/components/ui";
import { fdate } from "@/lib/util";

const EMPTY = { name: "", gender: "", dob: "", id_no: "", id_date: "", phone: "", address: "", note: "", branch_id: 0, agent_id: 0 };

export default function Customers() {
  const me = useMe(); const toast = useToast();
  const [q, setQ] = useState(""); const [branch, setBranch] = useState(0); const [agent, setAgent] = useState(0);
  const { data, loading, reload } = useApi<any[]>("customers" + qs({ q, branch, agent }));
  const [edit, setEdit] = useState<any | null>(null);
  const [photo, setPhoto] = useState(""); const [rm, setRm] = useState(false);
  const [busy, setBusy] = useState(false);
  const canAdmin = me.user.role !== "agent";
  const showBranch = me.org?.mode === "multi" && me.user.role === "owner";
  const showAgent = me.org?.agent_mode === "agents" && canAdmin;
  const open = (c?: any) => { setPhoto(""); setRm(false); setEdit(c ? { ...c } : { ...EMPTY, branch_id: me.user.branch || 0 }); };

  async function save() {
    setBusy(true);
    try {
      const body = { ...edit, photo, removePhoto: rm };
      if (edit.id) await api(`customers/${edit.id}`, { method: "PUT", body }); else await api("customers", { body });
      toast("បានរក្សាទុក"); setEdit(null); reload();
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  async function del(c: any) {
    if (!confirm(`លុបអតិថិជន "${c.name}" រួមទាំងកម្ចី និងការបង់ប្រាក់ទាំងអស់?`)) return;
    try { await api(`customers/${c.id}`, { method: "DELETE" }); toast("បានលុប"); reload(); } catch (e: any) { toast(e.message, true); }
  }
  const set = (k: string, v: any) => setEdit((s: any) => ({ ...s, [k]: v }));
  const rows = data || [];
  return (
    <div>
      <div className="bar">
        <input className="inp" style={{ width: 240 }} placeholder="🔍 ស្វែងរក ឈ្មោះ/ទូរស័ព្ទ/អត្តសញ្ញាណប័ណ្ណ" value={q} onChange={(e) => setQ(e.target.value)} />
        <OrgFilters branch={branch} agent={agent} setBranch={setBranch} setAgent={setAgent} />
        <span className="grow" />
        <button className="btn p" onClick={() => open()}>＋ អតិថិជនថ្មី</button>
      </div>
      {loading && !data ? <div className="empty">កំពុងផ្ទុក…</div> : (
        <ReportTable name="អតិថិជន" title="បញ្ជីអតិថិជនខ្ចីប្រាក់" sub={`សរុប ${rows.length} នាក់`} rows={rows} landscape
          cols={[
            { key: "no", label: "ល.រ", align: "c", render: (_r, i) => i + 1, text: (_r, i) => i + 1 },
            { key: "photo", label: "រូប", noExport: true, render: (r) => <Avatar id={r.id} name={r.name} has={r.has_photo} /> },
            { key: "name", label: "គោត្តនាម និងនាម", render: (r) => <Link href={`/loans?customer=${r.id}`}><b>{r.name}</b></Link>, text: (r) => r.name },
            { key: "gender", label: "ភេទ", text: (r) => r.gender },
            { key: "dob", label: "ថ្ងៃខែឆ្នាំកំណើត", render: (r) => fdate(r.dob), text: (r) => fdate(r.dob) },
            { key: "idn", label: "អត្តសញ្ញាណប័ណ្ណ", text: (r) => r.id_no },
            { key: "phone", label: "ទូរស័ព្ទ", text: (r) => r.phone },
            { key: "addr", label: "អាសយដ្ឋាន", text: (r) => r.address },
            ...(showBranch ? [{ key: "br", label: "សាខា", text: (r: any) => r.branch_name || "" }] : []),
            ...(showAgent ? [{ key: "ag", label: "ភ្នាក់ងារ", text: (r: any) => r.agent_name || "—" }] : []),
            { key: "loans", label: "កម្ចី", align: "c" as const, text: (r) => r.loans },
            { key: "act", label: "", noExport: true, render: (r: any) => (
              <span style={{ whiteSpace: "nowrap" }}>
                <Link className="btn sm" href={`/loans/new?customer=${r.id}`}>＋កម្ចី</Link>{" "}
                <button className="btn sm" onClick={() => open(r)}>កែ</button>{" "}
                {canAdmin && <button className="btn sm d" onClick={() => del(r)}>លុប</button>}
              </span>) },
          ]}
        />
      )}
      {edit && (
        <Modal title={edit.id ? "កែប្រែអតិថិជន" : "អតិថិជនថ្មី"} onClose={() => setEdit(null)}>
          <div className="form">
            <div className="full"><PhotoInput value={rm ? "__remove__" : photo} existingId={edit.has_photo ? edit.id : null} onChange={(v, r) => { setPhoto(v); setRm(!!r); }} /></div>
            <Field label="គោត្តនាម និងនាម *" full><input className="inp" value={edit.name} onChange={(e) => set("name", e.target.value)} autoFocus /></Field>
            <Field label="ភេទ"><select className="inp" value={edit.gender} onChange={(e) => set("gender", e.target.value)}><option value="">—</option><option>ប្រុស</option><option>ស្រី</option></select></Field>
            <Field label="ថ្ងៃខែឆ្នាំកំណើត"><input className="inp" type="date" value={edit.dob} onChange={(e) => set("dob", e.target.value)} /></Field>
            <Field label="លេខអត្តសញ្ញាណប័ណ្ណ"><input className="inp" value={edit.id_no} onChange={(e) => set("id_no", e.target.value)} /></Field>
            <Field label="ថ្ងៃចុះអត្តសញ្ញាណប័ណ្ណ"><input className="inp" type="date" value={edit.id_date} onChange={(e) => set("id_date", e.target.value)} /></Field>
            <Field label="លេខទូរស័ព្ទ"><input className="inp" value={edit.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
            {showBranch && <Field label="សាខា"><select className="inp" value={edit.branch_id || 0} onChange={(e) => set("branch_id", +e.target.value)}>{me.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
            {showAgent && <Field label="ភ្នាក់ងារ"><select className="inp" value={edit.agent_id || 0} onChange={(e) => set("agent_id", +e.target.value)}><option value={0}>— មិនកំណត់ —</option>{me.agents.filter((a) => !showBranch || !edit.branch_id || a.branch_id === edit.branch_id).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
            <Field label="អាសយដ្ឋាន" full><input className="inp" value={edit.address} onChange={(e) => set("address", e.target.value)} /></Field>
            <Field label="កំណត់ចំណាំ" full><input className="inp" value={edit.note} onChange={(e) => set("note", e.target.value)} /></Field>
          </div>
          <div className="acts"><button className="btn" onClick={() => setEdit(null)}>បោះបង់</button><button className="btn p" disabled={busy} onClick={save}>{busy ? "…" : "រក្សាទុក"}</button></div>
        </Modal>
      )}
    </div>
  );
}
