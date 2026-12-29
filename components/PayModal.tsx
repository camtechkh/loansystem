"use client";
import { useEffect, useMemo, useState } from "react";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { fdate, money, num, r2, todayKH } from "@/lib/util";
import { Field, Modal, StatusBadge } from "./ui";

export function PayModal({ loanId, onClose, onDone }: { loanId: number; onClose: () => void; onDone: () => void }) {
  const me = useMe(); const toast = useToast();
  const { data: L } = useApi<any>(`loans/${loanId}`);
  const today = todayKH();
  const [sel, setSel] = useState<number[]>([]);
  const [date, setDate] = useState(today);
  const [amt, setAmt] = useState({ principal: 0, interest: 0, fee: 0 });
  const [dirty, setDirty] = useState(false);
  const [receiver, setReceiver] = useState(me.user.name);
  const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const unpaid = useMemo(() => (L ? L.rows.filter((r: any) => !L.paidNos.includes(r.no)) : []), [L]);
  const incl = L?.params.feeMode === "included";

  useEffect(() => {
    if (!L) return;
    const due = unpaid.filter((r: any) => r.date <= date).map((r: any) => r.no);
    setSel(due.length ? due : unpaid.slice(0, 1).map((r: any) => r.no));
  }, [L]); // eslint-disable-line
  const expected = useMemo(() => {
    const rs = unpaid.filter((r: any) => sel.includes(r.no));
    return {
      principal: r2(rs.reduce((a: number, r: any) => a + r.principal, 0)),
      interest: r2(rs.reduce((a: number, r: any) => a + r.interest, 0)),
      fee: incl ? r2(rs.reduce((a: number, r: any) => a + r.admFee + r.colFee, 0)) : 0,
    };
  }, [sel, unpaid, incl]);
  useEffect(() => { if (!dirty) setAmt(expected); }, [expected, dirty]);

  if (!L) return <Modal title="ការបង់ប្រាក់" onClose={onClose}><div className="empty">កំពុងផ្ទុក…</div></Modal>;
  const cur = L.params.currency;
  const total = r2(amt.principal + amt.interest + amt.fee);
  const exp = r2(expected.principal + expected.interest + expected.fee);
  const diff = r2(total - exp);
  const toggle = (n: number) => { setDirty(false); setSel((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n])); };

  async function save() {
    setBusy(true);
    try {
      await api("payments", { body: { loan_id: loanId, pay_date: date, inst_nos: sel, ...amt, receiver, note } });
      toast("បានកត់ត្រាការបង់ប្រាក់"); onDone();
    } catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  const nm = (k: "principal" | "interest" | "fee") => (
    <input className="inp" type="number" step="any" min="0" value={amt[k]} onChange={(e) => { setDirty(true); setAmt({ ...amt, [k]: +e.target.value }); }} />
  );
  return (
    <Modal title={`កត់ត្រាការបង់ប្រាក់ — ${L.customer_name}`} onClose={onClose} wide>
      <div className="muted-box" style={{ marginBottom: 12 }}>
        {L.code} · ប្រាក់កម្ចី <b>{money(L.params.principal, cur)}</b> · បានបង់ {L.paidCount}/{L.count} គ្រា · នៅខ្វះ <b>{money(L.remaining, cur)}</b>
        {L.carry !== 0 && <> · លើស(+)/ខ្វះ(−) សរុប <b>{money(L.carry, cur)}</b></>}
      </div>
      <div className="grid g2" style={{ alignItems: "start" }}>
        <div>
          <div className="bar" style={{ marginBottom: 6 }}>
            <b>ជ្រើសរើសគ្រាដែលបង់</b><span className="grow" />
            <button className="btn sm" onClick={() => { setDirty(false); setSel(unpaid.filter((r: any) => r.date <= date).map((r: any) => r.no)); }}>គ្រាដល់កំណត់</button>
            <button className="btn sm" onClick={() => { setDirty(false); setSel(unpaid.slice(0, 1).map((r: any) => r.no)); }}>គ្រាបន្ទាប់</button>
          </div>
          <div className="tbl-wrap" style={{ maxHeight: 330 }}>
            <table className="t"><thead><tr><th></th><th>គ្រា</th><th>ថ្ងៃបង់</th><th className="r">សរុប</th><th></th></tr></thead>
              <tbody>{unpaid.map((r: any) => (
                <tr key={r.no} onClick={() => toggle(r.no)} style={{ cursor: "pointer" }}>
                  <td><input type="checkbox" readOnly checked={sel.includes(r.no)} /></td><td>{r.no}</td><td>{fdate(r.date)}</td>
                  <td className="r">{num(r.principal + r.interest + (incl ? r.admFee + r.colFee : 0), cur)}</td>
                  <td>{r.date < today ? <span className="badge red">ហួស</span> : r.date === today ? <span className="badge blue">ថ្ងៃនេះ</span> : ""}</td>
                </tr>))}</tbody></table>
          </div>
        </div>
        <div className="form">
          <Field label="ថ្ងៃប្រមូល"><input className="inp" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="អ្នកទទួល"><input className="inp" value={receiver} onChange={(e) => setReceiver(e.target.value)} /></Field>
          <Field label={`ប្រាក់ដើមប្រមូលបាន (${cur})`}>{nm("principal")}</Field>
          <Field label="ការប្រាក់ប្រមូលបាន">{nm("interest")}</Field>
          <Field label="ថ្លៃសេវាប្រមូលបាន" full>{nm("fee")}</Field>
          <div className="full muted-box">
            ត្រូវបង់តាមតារាង៖ <b>{money(exp, cur)}</b> · ប្រមូលបានពិត៖ <b>{money(total, cur)}</b>
            {diff !== 0 && <> · <span style={{ color: diff > 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>{diff > 0 ? "លើស" : "ខ្វះ"} {money(Math.abs(diff), cur)}</span></>}
          </div>
          <Field label="កំណត់ចំណាំ" full><input className="inp" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </div>
      <div className="acts"><button className="btn" onClick={onClose}>បោះបង់</button><button className="btn g" disabled={busy || !sel.length} onClick={save}>{busy ? "…" : `✔ បញ្ជាក់ការទទួលប្រាក់ ${money(total, cur)}`}</button></div>
    </Modal>
  );
}
