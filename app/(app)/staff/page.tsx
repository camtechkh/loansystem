"use client";
import { useState } from "react";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { Badge, Field, Modal } from "@/components/ui";
import { ROLES } from "@/lib/util";

export default function Staff() {
  const me = useMe(); const toast = useToast();
  const owner = me.user.role === "owner";
  const multi = me.org?.mode === "multi";
  const br = useApi<any[]>("branches"); const us = useApi<any[]>("users");
  const [be, setBe] = useState<any | null>(null); const [ue, setUe] = useState<any | null>(null); const [busy, setBusy] = useState(false);
  const saveB = async () => {
    setBusy(true);
    try { if (be.id) await api(`branches/${be.id}`, { method: "PUT", body: be }); else await api("branches", { body: be }); toast("បានរក្សាទុក"); setBe(null); br.reload(); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const saveU = async () => {
    setBusy(true);
    try { if (ue.id) await api(`users/${ue.id}`, { method: "PUT", body: ue }); else await api("users", { body: ue }); toast("បានរក្សាទុក"); setUe(null); us.reload(); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  const delB = async (b: any) => { if (!confirm(`លុបសាខា "${b.name}"?`)) return; try { await api(`branches/${b.id}`, { method: "DELETE" }); br.reload(); } catch (e: any) { toast(e.message, true); } };
  const delU = async (u: any) => { if (!confirm(`បិទគណនា "${u.name}"?`)) return; try { await api(`users/${u.id}`, { method: "DELETE" }); us.reload(); } catch (e: any) { toast(e.message, true); } };
  return (
    <div className="grid" style={{ gap: 20 }}>
      {multi && owner && (
        <div>
          <div className="bar"><h2 style={{ fontSize: 17 }}>សាខា</h2><span className="grow" /><button className="btn p" onClick={() => setBe({ name: "", address: "", phone: "", active: true })}>＋ សាខាថ្មី</button></div>
          <div className="tbl-wrap"><table className="t"><thead><tr><th>ឈ្មោះសាខា</th><th>អាសយដ្ឋាន</th><th>ទូរស័ព្ទ</th><th className="c">អតិថិជន</th><th className="c">ភ្នាក់ងារ</th><th>ស្ថានភាព</th><th></th></tr></thead>
            <tbody>{(br.data || []).map((b) => (
              <tr key={b.id}><td><b>{b.name}</b></td><td>{b.address}</td><td>{b.phone}</td><td className="c">{b.customers}</td><td className="c">{b.agents}</td><td>{b.active ? <Badge c="green">ដំណើរការ</Badge> : <Badge c="gray">បិទ</Badge>}</td>
                <td style={{ whiteSpace: "nowrap" }}><button className="btn sm" onClick={() => setBe({ ...b })}>កែ</button> <button className="btn sm d" onClick={() => delB(b)}>លុប</button></td></tr>))}</tbody></table></div>
        </div>
      )}
      <div>
        <div className="bar"><h2 style={{ fontSize: 17 }}>{me.org?.agent_mode === "agents" ? "ភ្នាក់ងារ និងអ្នកគ្រប់គ្រង" : "អ្នកប្រើប្រាស់"}</h2><span className="grow" />
          <button className="btn p" onClick={() => setUe({ name: "", username: "", password: "", phone: "", role: "agent", branch_id: me.user.branch || me.branches[0]?.id || 0, active: true })}>＋ បន្ថែម</button></div>
        <div className="tbl-wrap"><table className="t"><thead><tr><th>ឈ្មោះ</th><th>ឈ្មោះអ្នកប្រើ</th><th>តួនាទី</th>{multi && <th>សាខា</th>}<th>ទូរស័ព្ទ</th><th className="c">អតិថិជន</th><th>ស្ថានភាព</th><th></th></tr></thead>
          <tbody>{(us.data || []).map((u) => (
            <tr key={u.id}><td><b>{u.name}</b></td><td>{u.username}</td><td>{ROLES[u.role]}</td>{multi && <td>{u.branch_name}</td>}<td>{u.phone}</td><td className="c">{u.customers}</td><td>{u.active ? <Badge c="green">ដំណើរការ</Badge> : <Badge c="gray">បិទ</Badge>}</td>
              <td style={{ whiteSpace: "nowrap" }}><button className="btn sm" onClick={() => setUe({ ...u, password: "" })}>កែ</button> {u.role !== "owner" && <button className="btn sm d" onClick={() => delU(u)}>បិទ</button>}</td></tr>))}</tbody></table></div>
      </div>
      {be && (
        <Modal title={be.id ? "កែសាខា" : "សាខាថ្មី"} onClose={() => setBe(null)}>
          <div className="form">
            <Field label="ឈ្មោះសាខា *" full><input className="inp" value={be.name} onChange={(e) => setBe({ ...be, name: e.target.value })} autoFocus /></Field>
            <Field label="អាសយដ្ឋាន" full><input className="inp" value={be.address} onChange={(e) => setBe({ ...be, address: e.target.value })} /></Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={be.phone} onChange={(e) => setBe({ ...be, phone: e.target.value })} /></Field>
            <Field label="ស្ថានភាព"><select className="inp" value={be.active ? "1" : "0"} onChange={(e) => setBe({ ...be, active: e.target.value === "1" })}><option value="1">ដំណើរការ</option><option value="0">បិទ</option></select></Field>
          </div>
          <div className="acts"><button className="btn" onClick={() => setBe(null)}>បោះបង់</button><button className="btn p" disabled={busy} onClick={saveB}>រក្សាទុក</button></div>
        </Modal>
      )}
      {ue && (
        <Modal title={ue.id ? "កែអ្នកប្រើប្រាស់" : "បន្ថែមអ្នកប្រើប្រាស់"} onClose={() => setUe(null)}>
          <div className="form">
            <Field label="ឈ្មោះ *"><input className="inp" value={ue.name} onChange={(e) => setUe({ ...ue, name: e.target.value })} autoFocus /></Field>
            <Field label="ទូរស័ព្ទ"><input className="inp" value={ue.phone} onChange={(e) => setUe({ ...ue, phone: e.target.value })} /></Field>
            <Field label="ឈ្មោះអ្នកប្រើ (ចូលប្រើ) *"><input className="inp" value={ue.username} disabled={!!ue.id} onChange={(e) => setUe({ ...ue, username: e.target.value })} /></Field>
            <Field label={ue.id ? "ពាក្យសម្ងាត់ថ្មី (ទុកទទេ = មិនប្ដូរ)" : "ពាក្យសម្ងាត់ (≥ ៦ តួ) *"}><input className="inp" type="password" value={ue.password} onChange={(e) => setUe({ ...ue, password: e.target.value })} autoComplete="new-password" /></Field>
            {owner && ue.role !== "owner" && <Field label="តួនាទី"><select className="inp" value={ue.role} onChange={(e) => setUe({ ...ue, role: e.target.value })}><option value="agent">ភ្នាក់ងារ/បុគ្គលិកប្រមូល</option><option value="manager">អ្នកគ្រប់គ្រងសាខា</option></select></Field>}
            {owner && multi && ue.role !== "owner" && <Field label="សាខា"><select className="inp" value={ue.branch_id || 0} onChange={(e) => setUe({ ...ue, branch_id: +e.target.value })}>{(br.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
            {ue.id && <Field label="ស្ថានភាព"><select className="inp" value={ue.active ? "1" : "0"} onChange={(e) => setUe({ ...ue, active: e.target.value === "1" })}><option value="1">ដំណើរការ</option><option value="0">បិទ</option></select></Field>}
          </div>
          <div className="acts"><button className="btn" onClick={() => setUe(null)}>បោះបង់</button><button className="btn p" disabled={busy} onClick={saveU}>រក្សាទុក</button></div>
        </Modal>
      )}
    </div>
  );
}
