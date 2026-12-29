"use client";
import { useMemo, useState } from "react";
import { calcLoan, type LoanParams } from "@/lib/loan";
import { DAY_RULES, FEE_MODES, FEE_TYPES, FREQS, LOAN_TYPES, RATE_TYPES, TERM_UNITS, curSym, fdate, money, num, rateText, todayKH } from "@/lib/util";
import { Field } from "./ui";

export const DEFAULT_LOAN: LoanParams = {
  principal: 1000, currency: "USD", rate: 2, rateType: "monthly", term: 6, termUnit: "month", start: todayKH(),
  loanType: "fixed", freq: "monthly", dayRule: "none", admType: "", admVal: 0, colType: "", colVal: 0, feeMode: "included",
};

export function LoanForm({ value, onChange, holidays }: { value: LoanParams; onChange: (p: LoanParams) => void; holidays: string[] }) {
  const [showRows, setShowRows] = useState(false);
  const p = value;
  const set = (k: keyof LoanParams, v: any) => onChange({ ...p, [k]: v });
  const valid = p.principal > 0 && p.term > 0 && /^\d{4}-\d{2}-\d{2}$/.test(p.start);
  const calc = useMemo(() => (valid ? calcLoan(p, holidays) : null), [p, holidays, valid]);
  const cur = p.currency;
  const rateHint = p.rateType === "flat_amt" ? "ចំនួនលុយការប្រាក់សរុប" : p.rateType === "flat_pct" ? "% លើប្រាក់កម្ចីសរុប (ឧ. 10)" : "% (ឧ. 2 = 2%)";
  const num2 = (k: keyof LoanParams) => (
    <input className="inp" type="number" step="any" min="0" value={(p[k] as number) || ""} onChange={(e) => set(k, e.target.value === "" ? 0 : +e.target.value)} />
  );
  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="form">
        <Field label={`ប្រាក់កម្ចី (${curSym(cur)})`}>{num2("principal")}</Field>
        <Field label="រូបិយប័ណ្ណ"><select className="inp" value={cur} onChange={(e) => set("currency", e.target.value)}><option value="USD">ដុល្លារ ($)</option><option value="KHR">រៀល (៛)</option></select></Field>
        <Field label="ប្រភេទអត្រា"><select className="inp" value={p.rateType} onChange={(e) => set("rateType", e.target.value)}>{RATE_TYPES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label={`អត្រាការប្រាក់ — ${rateHint}`}>{num2("rate")}</Field>
        <Field label="រយៈពេល"><input className="inp" type="number" min="1" value={p.term || ""} onChange={(e) => set("term", Math.floor(+e.target.value))} /></Field>
        <Field label="ឯកតារយៈពេល"><select className="inp" value={p.termUnit} onChange={(e) => set("termUnit", e.target.value)}>{TERM_UNITS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="កាលបរិច្ឆេទខ្ចី (ចាប់ផ្ដើម)"><input className="inp" type="date" value={p.start} onChange={(e) => set("start", e.target.value)} /></Field>
        <Field label="ការបង់ប្រាក់ (ញឹកញាប់)"><select className="inp" value={p.freq} onChange={(e) => set("freq", e.target.value)}>{FREQS.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="ប្រភេទកម្ចី"><select className="inp" value={p.loanType} onChange={(e) => set("loanType", e.target.value)}>{LOAN_TYPES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="ការគណនាថ្ងៃបង់"><select className="inp" value={p.dayRule} onChange={(e) => set("dayRule", e.target.value)}>{DAY_RULES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="ថ្លៃសេវារដ្ឋបាល (ប្រភេទ)"><select className="inp" value={p.admType} onChange={(e) => set("admType", e.target.value)}>{FEE_TYPES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="ថ្លៃសេវារដ្ឋបាល (តម្លៃ)">{num2("admVal")}</Field>
        <Field label="ថ្លៃសេវាប្រមូល (ប្រភេទ)"><select className="inp" value={p.colType} onChange={(e) => set("colType", e.target.value)}>{FEE_TYPES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
        <Field label="ថ្លៃសេវាប្រមូល (តម្លៃ)">{num2("colVal")}</Field>
        <Field label="របៀបបង់ថ្លៃសេវា" full><select className="inp" value={p.feeMode} onChange={(e) => set("feeMode", e.target.value)}>{FEE_MODES.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}</select></Field>
      </div>
      {calc ? (
        <div className="card" style={{ background: "var(--bg)" }}>
          <h2>លទ្ធផលគណនា (ត្រួតពិនិត្យមុនរក្សាទុក)</h2>
          <div className="grid g4" style={{ gap: 10 }}>
            <div><div className="mut">ចំនួនគ្រាបង់សរុប</div><b>{calc.count} គ្រា</b></div>
            <div><div className="mut">ប្រាក់ដើម/គ្រា</div><b>{money(calc.principalPer, cur)}</b></div>
            <div><div className="mut">ការប្រាក់សរុប</div><b>{money(calc.totalInterest, cur)}</b></div>
            <div><div className="mut">សរុបត្រូវសង</div><b>{money(calc.totalOwed, cur)}</b></div>
            <div><div className="mut">ថ្លៃសេវាសរុប</div><b>{money(calc.feeTotal, cur)}</b></div>
            <div><div className="mut">អត្រា</div><b>{rateText(p.rate, p.rateType, cur)}</b></div>
            <div><div className="mut">បង់គ្រាដំបូង</div><b>{fdate(calc.rows[0]?.date)}</b></div>
            <div><div className="mut">បង់គ្រាចុងក្រោយ</div><b>{fdate(calc.rows[calc.rows.length - 1]?.date)}</b></div>
          </div>
          <div style={{ marginTop: 10 }}><button type="button" className="btn sm" onClick={() => setShowRows(!showRows)}>{showRows ? "លាក់" : "មើល"}តារាងបង់ប្រាក់</button></div>
          {showRows && (
            <div className="tbl-wrap" style={{ marginTop: 8, maxHeight: 320 }}>
              <table className="t"><thead><tr><th>ល.រ</th><th>ថ្ងៃបង់</th><th className="r">ប្រាក់ដើម</th><th className="r">ការប្រាក់</th><th className="r">សរុប</th><th className="r">នៅសល់</th></tr></thead>
                <tbody>{calc.rows.map((r) => <tr key={r.no}><td>{r.no}</td><td>{fdate(r.date)}</td><td className="r">{num(r.principal, cur)}</td><td className="r">{num(r.interest, cur)}</td><td className="r">{num(r.total, cur)}</td><td className="r">{num(r.balance, cur)}</td></tr>)}</tbody></table>
            </div>
          )}
        </div>
      ) : <div className="muted-box">សូមបំពេញព័ត៌មានកម្ចីឲ្យគ្រប់ ដើម្បីមើលលទ្ធផលគណនា</div>}
    </div>
  );
}
