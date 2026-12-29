"use client";
import { useMemo, useState } from "react";
import { api, qs, useApi, useMe, useToast } from "@/lib/client";
import { Badge, Field, LoadBtn, Modal, ReportTable } from "@/components/ui";
import { Plus, Trash2, TrendingDown, TrendingUp } from "@/components/icons";
import { curName, fdate, money, num, todayKH } from "@/lib/util";

const INC = ["ថ្លៃសេវាផ្សេងៗ", "ការប្រាក់ធនាគារ", "លក់ទ្រព្យ", "ដើមទុនបន្ថែម", "ផ្សេងៗ"];
const EXP = ["ជួលការិយាល័យ", "ប្រាក់ខែបុគ្គលិក", "អគ្គិសនី/ទឹក", "ឥន្ធនៈ/ធ្វើដំណើរ", "ទីផ្សារ/ផ្សព្វផ្សាយ", "ការិយាល័យ/សម្ភារៈ", "ពន្ធ/អាជ្ញាប័ណ្ណ", "ផ្សេងៗ"];

export default function Transactions() {
  const me = useMe(); const toast = useToast();
  const t = todayKH();
  const [from, setFrom] = useState(t.slice(0, 8) + "01"); const [to, setTo] = useState(t);
  const [kind, setKind] = useState(""); const [branch, setBranch] = useState(0);
  const { data, reload, loading } = useApi<any[]>("tx" + qs({ from, to, kind, branch }));
  const [edit, setEdit] = useState<any>(null); const [busy, setBusy] = useState(false);
  const multi = me.org?.mode === "multi" && me.user.role === "owner";
  const sums = useMemo(() => {
    const o: any = { USD: { i: 0, e: 0 }, KHR: { i: 0, e: 0 } };
    for (const r of data || []) o[r.currency][r.kind === "income" ? "i" : "e"] += r.amount;
    return o;
  }, [data]);
  async function save() {
    setBusy(true);
    try { await api("tx", { method: "POST", body: edit }); toast("បានរក្សាទុក"); setEdit(null); reload(); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  async function del(r: any) {
    if (!confirm("លុបប្រតិបត្តិការនេះ?")) return;
    try { await api("tx/" + r.id, { method: "DELETE" }); toast("បានលុប"); reload(); } catch (e: any) { toast(e.message, true); }
  }
  return (
    <div>
      <div className="grid g4" style={{ marginBottom: 14 }}>
        {(["USD", "KHR"] as const).flatMap((c) => [
          <div key={c + "i"} className="kpi"><div className="ic"><TrendingUp size={20} /></div><div className="l">ចំណូលផ្សេងៗ ({curName(c)})</div><div className="v">{money(sums[c].i, c)}</div></div>,
          <div key={c + "e"} className="kpi red"><div className="ic"><TrendingDown size={20} /></div><div className="l">ចំណាយ ({curName(c)})</div><div className="v">{money(sums[c].e, c)}</div></div>,
        ])}
      </div>
      <div className="bar">
        <label className="mut">ពី <input className="inp" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="mut">ដល់ <input className="inp" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <select className="inp" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">ចំណូល + ចំណាយ</option><option value="income">ចំណូលប៉ុណ្ណោះ</option><option value="expense">ចំណាយប៉ុណ្ណោះ</option></select>
        {multi && <select className="inp" value={branch} onChange={(e) => setBranch(+e.target.value)}><option value={0}>គ្រប់សាខា</option>{me.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        <span className="grow" />
        <button className="btn p" onClick={() => setEdit({ kind: "expense", tx_date: t, category: EXP[0], amount: "", currency: "USD", note: "", branch_id: me.user.branch || 0 })}><Plus />បញ្ចូលចំណូល/ចំណាយ</button>
      </div>
      {loading && !data ? <div className="empty">កំពុងផ្ទុក…</div> : (
        <ReportTable name="ចំណូលចំណាយផ្សេងៗ" title="បញ្ជីចំណូល / ចំណាយផ្សេងៗ" sub={`ពី ${fdate(from)} ដល់ ${fdate(to)}`} rows={data || []} landscape
          cols={[
            { key: "no", label: "ល.រ", align: "c", render: (_r: any, i: number) => i + 1, text: (_r: any, i: number) => i + 1 },
            { key: "d", label: "កាលបរិច្ឆេទ", render: (r: any) => fdate(r.tx_date), text: (r: any) => fdate(r.tx_date) },
            { key: "k", label: "ប្រភេទ", render: (r: any) => <Badge c={r.kind === "income" ? "green" : "red"}>{r.kind === "income" ? "ចំណូល" : "ចំណាយ"}</Badge>, text: (r: any) => (r.kind === "income" ? "ចំណូល" : "ចំណាយ") },
            { key: "c", label: "ចំណងជើង", text: (r: any) => r.category },
            ...(multi ? [{ key: "b", label: "សាខា", text: (r: any) => r.branch_name || "" }] : []),
            { key: "n", label: "កំណត់ចំណាំ", text: (r: any) => r.note },
            { key: "u", label: "អ្នកបញ្ចូល", text: (r: any) => r.by_name },
            { key: "a", label: "ចំនួន", align: "r", render: (r: any) => <b style={{ color: r.kind === "income" ? "var(--green)" : "var(--red)" }}>{r.kind === "income" ? "+" : "−"}{num(r.amount, r.currency)} {r.currency === "USD" ? "$" : "៛"}</b>, text: (r: any) => `${r.kind === "income" ? "" : "-"}${num(r.amount, r.currency)} ${r.currency}` },
            { key: "x", label: "", noExport: true, render: (r: any) => <button className="btn sm d" onClick={() => del(r)} aria-label="លុប"><Trash2 /></button>, text: () => "" },
          ] as any}
          empty="មិនទាន់មានប្រតិបត្តិការ" />
      )}
      {edit && (
        <Modal title="បញ្ចូលចំណូល / ចំណាយ" onClose={() => setEdit(null)}>
          <div className="form">
            <Field label="ប្រភេទ"><select className="inp" value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value, category: (e.target.value === "income" ? INC : EXP)[0] })}><option value="expense">ចំណាយ</option><option value="income">ចំណូលផ្សេងៗ</option></select></Field>
            <Field label="កាលបរិច្ឆេទ"><input className="inp" type="date" value={edit.tx_date} onChange={(e) => setEdit({ ...edit, tx_date: e.target.value })} /></Field>
            <Field label="ចំណងជើង"><input className="inp" list="txcats" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} /><datalist id="txcats">{(edit.kind === "income" ? INC : EXP).map((c) => <option key={c} value={c} />)}</datalist></Field>
            <Field label="ចំនួនទឹកប្រាក់"><div style={{ display: "flex", gap: 6 }}><input className="inp" type="number" min="0" step="any" value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} autoFocus /><select className="inp" style={{ width: 90 }} value={edit.currency} onChange={(e) => setEdit({ ...edit, currency: e.target.value })}><option value="USD">$</option><option value="KHR">៛</option></select></div></Field>
            {multi && <Field label="សាខា"><select className="inp" value={edit.branch_id || 0} onChange={(e) => setEdit({ ...edit, branch_id: +e.target.value })}>{me.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
            <Field label="កំណត់ចំណាំ" full><input className="inp" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
          <div className="acts"><button className="btn" onClick={() => setEdit(null)}>បោះបង់</button><LoadBtn className="btn p" loading={busy} onClick={save}>រក្សាទុក</LoadBtn></div>
        </Modal>
      )}
    </div>
  );
}
