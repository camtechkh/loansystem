"use client";
import { Banknote, CheckCircle2, Pencil, Trash2 } from "@/components/icons";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { Avatar, ExportButtons, Modal, StatusBadge } from "@/components/ui";
import { PayModal } from "@/components/PayModal";
import { LoanForm } from "@/components/LoanForm";
import { payoffQuote, calcLoan, loanStatus, type LoanParams } from "@/lib/loan";
import { DAY_RULES, FEE_MODES, FREQS, curName, fdate, lab, money, num, rateText, todayKH } from "@/lib/util";

export default function LoanDetail() {
  const { id } = useParams<{ id: string }>();
  const me = useMe(); const toast = useToast(); const router = useRouter();
  const { data: L, reload } = useApi<any>(`loans/${id}`);
  const { data: hol } = useApi<any[]>("holidays");
  const [tab, setTab] = useState("schedule");
  const [pay, setPay] = useState(false); const [edit, setEdit] = useState<LoanParams | null>(null);
  const [disc, setDisc] = useState(0); const [busy, setBusy] = useState(false);
  const holidays = useMemo(() => (hol || []).map((h) => h.hdate), [hol]);
  const schedRef = useRef<HTMLDivElement>(null); const contractRef = useRef<HTMLDivElement>(null);
  const admin = me.user.role !== "agent";
  const today = todayKH();

  const quote = useMemo(() => {
    if (!L) return null;
    const p: LoanParams = L.params; const calc = calcLoan(p, holidays);
    const st = loanStatus(p, calc, L.payments.map((x: any) => ({ ...x, inst_nos: x.inst_nos || [] })), today);
    return payoffQuote(p, calc, st, disc);
  }, [L, disc, holidays, today]);

  if (!L) return <div className="empty">កំពុងផ្ទុក…</div>;
  const p: LoanParams = L.params; const cur = p.currency; const incl = p.feeMode === "included";
  const org = me.org!;
  const showAdm = incl && L.rows.some((r: any) => r.admFee > 0); const showCol = incl && L.rows.some((r: any) => r.colFee > 0);
  const fname = `${L.code}_${L.customer_name}`;

  async function doPayoff() {
    if (!quote || !confirm(`បញ្ជាក់ទទួលប្រាក់បង់ផ្ដាច់ ${money(quote.total, cur)} ?`)) return;
    setBusy(true);
    try {
      await api("payments", { body: { loan_id: L.id, kind: "payoff", pay_date: today, principal: quote.principal, interest: quote.interest, fee: quote.fee, discount: quote.discount, note: "បង់ផ្ដាច់" } });
      toast("បានបង់ផ្ដាច់កម្ចី"); setDisc(0); reload();
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  async function delPay(pid: number) {
    if (!confirm("លុបការបង់ប្រាក់នេះ?")) return;
    try { await api(`payments/${pid}`, { method: "DELETE" }); toast("បានលុប"); reload(); } catch (e: any) { toast(e.message, true); }
  }
  async function saveEdit() {
    if (!edit) return; setBusy(true);
    try { await api(`loans/${L.id}`, { method: "PUT", body: { ...edit, note: L.note } }); toast("បានកែប្រែ"); setEdit(null); reload(); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  }
  async function delLoan() {
    if (!confirm("លុបកម្ចីនេះ រួមទាំងប្រវត្តិការបង់ប្រាក់?")) return;
    try { await api(`loans/${L.id}`, { method: "DELETE" }); toast("បានលុប"); router.push("/loans"); } catch (e: any) { toast(e.message, true); }
  }
  const stOf = (r: any) => (L.paidNos.includes(r.no) ? "paid" : r.date < today ? "late" : r.date === today ? "today" : "wait");
  const cu = L.customer;
  const periodWord = p.rateType === "daily" ? "ក្នុងមួយថ្ងៃ" : p.rateType === "weekly" ? "ក្នុងមួយសប្ដាហ៍" : p.rateType === "monthly" ? "ក្នុងមួយខែ" : "សរុប";

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card" style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <Avatar id={cu.id} name={cu.name} has={cu.has_photo} size={64} />
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{L.customer_name} <StatusBadge s={L.status} days={L.overdueDays} /></div>
          <div className="mut">{L.code} · {cu.phone || "—"} · {cu.address || ""}</div>
          <div className="mut">{L.branch_name}{L.agent_name ? ` · ភ្នាក់ងារ ${L.agent_name}` : ""}</div>
        </div>
        <div className="bar" style={{ margin: 0 }}>
          {!L.closed && <button className="btn g" onClick={() => setPay(true)}><Banknote />ទទួលប្រាក់</button>}
          {admin && <button className="btn" onClick={() => setEdit({ ...p })}><Pencil />កែ</button>}
          {admin && <button className="btn d" onClick={delLoan}><Trash2 />លុប</button>}
        </div>
      </div>
      <div className="grid g4">
        <div className="kpi"><div className="l">ប្រាក់កម្ចី</div><div className="v">{money(p.principal, cur)}</div><div className="s">{rateText(p.rate, p.rateType, cur)} · {p.term} {p.termUnit === "day" ? "ថ្ងៃ" : "ខែ"}</div></div>
        <div className="kpi blue"><div className="l">សរុបត្រូវសង</div><div className="v">{money(L.totalOwed, cur)}</div><div className="s">ការប្រាក់ {money(L.totalInterest, cur)}{incl && L.feeTotal ? ` · សេវា ${money(L.feeTotal, cur)}` : ""}</div></div>
        <div className="kpi gold"><div className="l">ប្រមូលបានសរុប</div><div className="v">{money(L.collected, cur)}</div><div className="s">បានបង់ {L.paidCount}/{L.count} គ្រា</div></div>
        <div className={"kpi" + (L.overdueCount ? " red" : "")}><div className="l">នៅខ្វះ / ប្រាក់ដើមនៅសល់</div><div className="v">{money(L.remaining, cur)}</div><div className="s">ប្រាក់ដើម {money(L.principalLeft, cur)}{L.dueNow.count ? ` · ត្រូវបង់ឥឡូវ ${money(L.dueNow.principal + L.dueNow.interest + L.dueNow.fee, cur)}` : ""}</div></div>
      </div>

      <div className="tabs hide-print">
        {[["schedule", "តារាងបង់ប្រាក់"], ["contract", "កិច្ចសន្យា"], ["payments", `ប្រវត្តិការបង់ (${L.payments.length})`], ["payoff", "បង់ផ្ដាច់"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
      </div>

      {tab === "schedule" && (
        <div>
          <div className="bar hide-print"><ExportButtons target={schedRef} name={`តារាងបង់ប្រាក់_${fname}`} /></div>
          <div className="sheet" ref={schedRef}>
            <div className="rh"><div className="org">{org.name}</div><div className="sub">{org.address} · ទូរស័ព្ទ {org.phone}</div><div className="ttl">តារាងបង់ប្រាក់</div></div>
            <div className="grid g3" style={{ gap: 4, fontSize: 14, marginBottom: 10 }}>
              <div>ឈ្មោះ៖ <b>{L.customer_name}</b></div><div>ទូរស័ព្ទ៖ {cu.phone}</div><div>អាសយដ្ឋាន៖ {cu.address}</div>
              <div>ទឹកប្រាក់៖ <b>{money(p.principal, cur)}</b></div><div>អត្រា៖ {rateText(p.rate, p.rateType, cur)}</div><div>ប្រភេទកម្ចី៖ {p.loanType === "fixed" ? "ថេរ" : "ថយ"}</div>
              <div>ថ្ងៃខ្ចី៖ {fdate(p.start)}</div><div>រយៈពេល៖ {p.term} {p.termUnit === "day" ? "ថ្ងៃ" : "ខែ"}</div><div>ការបង់៖ {lab(FREQS, p.freq)} · {lab(DAY_RULES, p.dayRule)}</div>
            </div>
            <div className="tbl-wrap" style={{ borderColor: "#cfd6e2" }}>
              <table className="t"><thead><tr><th className="c">ល.រ</th><th>ថ្ងៃបង់ប្រាក់</th><th className="r">ប្រាក់ដើម</th><th className="r">ការប្រាក់</th>{showAdm && <th className="r">សេវារដ្ឋបាល</th>}{showCol && <th className="r">សេវាប្រមូល</th>}<th className="r">សរុបត្រូវបង់</th><th className="r">ប្រាក់ដើមនៅសល់</th><th className="c">ស្ថានភាព</th></tr></thead>
                <tbody>{L.rows.map((r: any) => { const s = stOf(r); return (
                  <tr key={r.no}><td className="c">{r.no}</td><td>{fdate(r.date, true)}</td><td className="r">{num(r.principal, cur)}</td><td className="r">{num(r.interest, cur)}</td>
                    {showAdm && <td className="r">{num(r.admFee, cur)}</td>}{showCol && <td className="r">{num(r.colFee, cur)}</td>}
                    <td className="r"><b>{num(r.total, cur)}</b></td><td className="r">{num(r.balance, cur)}</td>
                    <td className="c">{s === "paid" ? <span className="badge green">បង់រួច</span> : s === "late" ? <span className="badge red">ហួសថ្ងៃ</span> : s === "today" ? <span className="badge blue">ដល់ថ្ងៃបង់</span> : <span className="badge yellow">មិនទាន់ដល់ពេល</span>}</td></tr>); })}</tbody>
                <tfoot><tr><td></td><td>សរុប</td><td className="r">{num(L.rows.reduce((a: number, r: any) => a + r.principal, 0), cur)}</td><td className="r">{num(L.rows.reduce((a: number, r: any) => a + r.interest, 0), cur)}</td>{showAdm && <td className="r">{num(L.rows.reduce((a: number, r: any) => a + r.admFee, 0), cur)}</td>}{showCol && <td className="r">{num(L.rows.reduce((a: number, r: any) => a + r.colFee, 0), cur)}</td>}<td className="r">{num(L.rows.reduce((a: number, r: any) => a + r.total, 0), cur)}</td><td colSpan={2}></td></tr></tfoot></table>
            </div>
            {!incl && L.feeTotal > 0 && <div style={{ marginTop: 8, fontSize: 13 }}>ថ្លៃសេវា (បង់ដោយឡែក)៖ រដ្ឋបាល {money(L.calc.admTotal, cur)} + ប្រមូល {money(L.calc.colTotal, cur)} = <b>{money(L.feeTotal, cur)}</b></div>}
            <div className="sign"><div>ហត្ថលេខា និងត្រាម្ចាស់កម្ចី<br /><br /><br /><br />{org.name}</div><div></div><div>ហត្ថលេខាអ្នកខ្ចីប្រាក់<br /><br /><br /><br />ឈ្មោះ៖ {L.customer_name}</div></div>
          </div>
        </div>
      )}

      {tab === "contract" && (
        <div>
          <div className="bar hide-print"><ExportButtons target={contractRef} name={`កិច្ចសន្យា_${fname}`} /></div>
          <div className="sheet contract" ref={contractRef} style={{ lineHeight: 1.75 }}>
            <div className="center" style={{ fontWeight: 700 }}>ព្រះរាជាណាចក្រកម្ពុជា<br />ជាតិ សាសនា ព្រះមហាក្សត្រ</div>
            <div className="rh" style={{ marginTop: 10 }}><div className="ttl" style={{ fontSize: 22 }}>កិច្ចសន្យាខ្ចីប្រាក់</div><div className="sub">លេខកិច្ចសន្យា៖ {L.code} · ថ្ងៃធ្វើកិច្ចសន្យា៖ {fdate(p.start)}</div></div>
            <p><b>ភាគី ក (អ្នកឲ្យខ្ចី)</b> ឈ្មោះ/ក្រុមហ៊ុន៖ <b>{org.name}</b> · អាសយដ្ឋាន៖ {org.address} · ទូរស័ព្ទ៖ {org.phone}</p>
            <p><b>ភាគី ខ (អ្នកខ្ចី)</b> ឈ្មោះ៖ <b>{cu.name}</b> · ភេទ៖ {cu.gender || "—"} · ថ្ងៃខែឆ្នាំកំណើត៖ {fdate(cu.dob) || "—"} · ទូរស័ព្ទ៖ {cu.phone || "—"} · អាសយដ្ឋាន៖ {cu.address || "—"} · អត្តសញ្ញាណប័ណ្ណ៖ {cu.id_no || "—"}{cu.id_date ? ` (ចុះ ${fdate(cu.id_date)})` : ""}</p>
            <p><b>ព័ត៌មានកម្ចី</b> ប្រាក់កម្ចី៖ <b>{money(p.principal, cur)}</b> ({curName(cur)}) · អត្រាការប្រាក់ ({periodWord})៖ <b>{rateText(p.rate, p.rateType, cur)}</b> · រយៈពេល៖ {p.term} {p.termUnit === "day" ? "ថ្ងៃ" : "ខែ"} · ថ្ងៃខ្ចី៖ {fdate(p.start)} · ប្រភេទ៖ {p.loanType === "fixed" ? "ថេរ" : "ថយ"} · របៀបបង់៖ {lab(FREQS, p.freq)} · ចំនួនគ្រា៖ {L.count} គ្រា · ថ្លៃសេវា៖ {L.feeTotal ? `រដ្ឋបាល ${money(L.calc.admTotal, cur)} + ប្រមូល ${money(L.calc.colTotal, cur)} (${lab(FEE_MODES, p.feeMode)})` : "គ្មាន"}</p>
            {[
              ["មាត្រា ១៖ គោលបំណង", "កិច្ចសន្យានេះកើតឡើងដោយការព្រមព្រៀងគ្នារវាងភាគី ក និងភាគី ខ ដើម្បីកំណត់លក្ខខណ្ឌនៃការខ្ចី និងផ្ដល់ប្រាក់កម្ចីមួយចំនួន ដូចមានចែងក្នុងព័ត៌មានកម្ចីខាងលើ។"],
              ["មាត្រា ២៖ ចំនួនប្រាក់កម្ចី និងអត្រាការប្រាក់", "ភាគី ក យល់ព្រមផ្ដល់ប្រាក់កម្ចីជូនភាគី ខ តាមចំនួន និងរូបិយប័ណ្ណដែលបានកំណត់ខាងលើ ដោយគិតការប្រាក់តាមអត្រាដែលបានព្រមព្រៀងគ្នា រហូតដល់ភាគី ខ សងប្រាក់ដើមទាំងអស់ត្រឡប់មកវិញ។"],
              ["មាត្រា ៣៖ របៀបបង់ប្រាក់", "ភាគី ខ ត្រូវបង់ប្រាក់ដើម និងការប្រាក់ជូនភាគី ក តាមកាលកំណត់ និងភាពញឹកញាប់ដែលបានកំណត់ក្នុងព័ត៌មានកម្ចី ដោយផ្អែកលើតារាងបង់ប្រាក់ដែលភាគីទាំងពីរបានឯកភាពគ្នា។"],
              ["មាត្រា ៤៖ កាតព្វកិច្ចរបស់ភាគី ខ", "ភាគី ខ ត្រូវបង់ប្រាក់ត្រូវពេលវេលា ជូនដំណឹងភាគី ក ជាមុនរាល់ករណីមានការលំបាកក្នុងការបង់ប្រាក់ និងមិនត្រូវប្រើប្រាក់កម្ចីនេះខុសពីគោលបំណងដែលបានព្រមព្រៀងគ្នាឡើយ។"],
              ["មាត្រា ៥៖ ការខកខានបង់ប្រាក់", "ក្នុងករណីភាគី ខ បង់ប្រាក់យឺតជាងកាលកំណត់ ភាគី ខ ត្រូវទទួលខុសត្រូវចំពោះការគិតការប្រាក់បន្ថែម ឬថ្លៃពិន័យ ដូចមានចែងក្នុងលក្ខខណ្ឌដែលភាគីទាំងពីរបានព្រមព្រៀងគ្នាដាច់ដោយឡែក។"],
              ["មាត្រា ៦៖ ការទូទាត់មុនកាលកំណត់", "ភាគី ខ អាចទូទាត់ប្រាក់ដើមទាំងអស់ ឬមួយផ្នែកមុនកាលកំណត់បាន ដោយជូនដំណឹងទៅភាគី ក ជាមុន។"],
              ["មាត្រា ៧៖ ការដោះស្រាយវិវាទ", "រាល់វិវាទណាមួយកើតឡើងទាក់ទងនឹងកិច្ចសន្យានេះ ភាគីទាំងពីរនឹងព្យាយាមដោះស្រាយដោយសន្តិវិធីជាមុនសិន។ ករណីមិនអាចដោះស្រាយបាន ភាគីទាំងពីរនឹងដាក់សំណុំរឿងទៅសាលាដំបូងដែលមានសមត្ថកិច្ចដោះស្រាយស្របតាមច្បាប់កម្ពុជា។"],
              ["មាត្រា ៨៖ អានុភាពកិច្ចសន្យា", "កិច្ចសន្យានេះមានអានុភាពជាធរមានចាប់ពីថ្ងៃចុះហត្ថលេខាដោយភាគីទាំងពីរ រហូតដល់ភាគី ខ បានសងប្រាក់ដើម និងការប្រាក់ទាំងអស់ជូនភាគី ក រួចរាល់។"],
            ].map(([h, t]) => <div key={h}><p style={{ fontWeight: 700, marginTop: 8 }}>{h}</p><p>{t}</p></div>)}
            <div className="sign"><div><b>ភាគី ក (អ្នកឲ្យខ្ចី)</b><br />(ស្នាមមេដៃ និងឈ្មោះ)<br /><br /><br />{org.name}</div><div><b>អ្នកធានា</b><br />(ស្នាមមេដៃ និងឈ្មោះ)<br /><br /><br />........................</div><div><b>ភាគី ខ (អ្នកខ្ចី)</b><br />(ស្នាមមេដៃ និងឈ្មោះ)<br /><br /><br />{cu.name}</div></div>
          </div>
        </div>
      )}

      {tab === "payments" && (
        <div className="tbl-wrap"><table className="t"><thead><tr><th>ថ្ងៃ</th><th>គ្រាទី</th><th className="r">ប្រាក់ដើម</th><th className="r">ការប្រាក់</th><th className="r">សេវា</th><th className="r">សរុប</th><th>អ្នកទទួល</th><th>ចំណាំ</th><th></th></tr></thead>
          <tbody>{L.payments.map((x: any) => (
            <tr key={x.id}><td>{fdate(x.pay_date)}</td><td>{x.kind === "payoff" ? <span className="badge green">បង់ផ្ដាច់ ({(x.inst_nos || []).length} គ្រា)</span> : (x.inst_nos || []).join(", ")}</td>
              <td className="r">{num(x.principal, cur)}</td><td className="r">{num(x.interest, cur)}</td><td className="r">{num(x.fee, cur)}</td><td className="r"><b>{num(x.principal + x.interest + x.fee, cur)}</b></td>
              <td>{x.receiver}</td><td>{x.note}{x.discount ? ` (បញ្ចុះ ${money(x.discount, cur)})` : ""}</td><td>{admin && <button className="btn sm d" onClick={() => delPay(x.id)}>លុប</button>}</td></tr>))}
            {!L.payments.length && <tr><td colSpan={9}><div className="empty">មិនទាន់មានការបង់ប្រាក់</div></td></tr>}</tbody></table></div>
      )}

      {tab === "payoff" && quote && (
        <div className="card" style={{ maxWidth: 640 }}>
          <h2>បង់ផ្ដាច់កម្ចី</h2>
          {L.closed ? <div className="badge green">កម្ចីនេះបានបង់ចប់/ផ្ដាច់រួចហើយ</div> : (
            <>
              <table className="t"><tbody>
                <tr><td>ប្រាក់ដើមនៅសល់</td><td className="r">{money(quote.principalOrig, cur)}</td></tr>
                <tr><td>ការប្រាក់នៅសល់ (តាមកិច្ចសន្យា)</td><td className="r">{money(quote.interestOrig, cur)}</td></tr>
                {incl && <tr><td>ថ្លៃសេវានៅសល់</td><td className="r">{money(quote.feeOrig, cur)}</td></tr>}
                <tr><td><b>សរុបនៅខ្វះទាំងអស់</b></td><td className="r"><b>{money(quote.gross, cur)}</b></td></tr>
                <tr><td>បញ្ចុះតម្លៃ (ដកពីការប្រាក់ → សេវា → ប្រាក់ដើម)</td><td className="r"><input className="inp" style={{ width: 140, textAlign: "right" }} type="number" min="0" step="any" value={disc || ""} onChange={(e) => setDisc(+e.target.value)} /></td></tr>
                <tr><td><b>សរុបត្រូវបង់ផ្ដាច់</b></td><td className="r" style={{ fontSize: 18 }}><b>{money(quote.total, cur)}</b></td></tr>
              </tbody></table>
              <div className="acts"><button className="btn g" disabled={busy || quote.total <= 0} onClick={doPayoff}><CheckCircle2 />ទទួលប្រាក់ និងបិទកម្ចី</button></div>
            </>
          )}
        </div>
      )}

      {pay && <PayModal loanId={L.id} onClose={() => setPay(false)} onDone={() => { setPay(false); reload(); }} />}
      {edit && (
        <Modal title="កែប្រែកម្ចី" onClose={() => setEdit(null)} wide>
          <div className="badge yellow" style={{ whiteSpace: "normal", marginBottom: 10 }}>ប្រយ័ត្ន៖ ការកែប្រែលក្ខខណ្ឌនឹងគណនាតារាងបង់ប្រាក់ឡើងវិញ ហើយការបង់ប្រាក់ដែលបានកត់ត្រារួចរក្សាទុកដដែល។</div>
          <LoanForm value={edit} onChange={setEdit} holidays={holidays} />
          <div className="acts"><button className="btn" onClick={() => setEdit(null)}>បោះបង់</button><button className="btn p" disabled={busy} onClick={saveEdit}>រក្សាទុក</button></div>
        </Modal>
      )}
    </div>
  );
}
