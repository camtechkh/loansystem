"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";

export default function Register() {
  const [f, setF] = useState({ orgName: "", name: "", username: "", password: "", phone: "", address: "", mode: "multi", agentMode: "agents" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api("auth/register", { body: f }); location.href = "/dashboard"; } catch (x: any) { setErr(x.message); setBusy(false); }
  }
  const Opt = ({ k, v, t, d }: { k: "mode" | "agentMode"; v: string; t: string; d: string }) => (
    <label className={"opt" + (f[k] === v ? " on" : "")}><input type="radio" checked={f[k] === v} onChange={() => set(k, v)} /><span><b>{t}</b><br /><span className="mut" style={{ fontSize: 13 }}>{d}</span></span></label>
  );
  return (
    <div className="auth">
      <form className="box grid" onSubmit={go} style={{ width: "min(620px,100%)" }}>
        <div><h1>បង្កើតស្ថាប័នកម្ចីថ្មី</h1><div className="mut">ជ្រើសរើសគំរូប្រើប្រាស់ ហើយបង្កើតគណនីម្ចាស់</div></div>
        <div className="grid g2">
          <Opt k="mode" v="single" t="អាជីវកម្មតែមួយ" d="គ្មានសាខា (ការិយាល័យតែមួយ)" />
          <Opt k="mode" v="multi" t="កម្ចីច្រើនសាខា" d="មានសាខាច្រើន មើលរបាយការណ៍តាមសាខា" />
          <Opt k="agentMode" v="agents" t="មានភ្នាក់ងារប្រមូល" d="បុគ្គលិក/ភ្នាក់ងារម្នាក់ៗមានអតិថិជនរៀងខ្លួន" />
          <Opt k="agentMode" v="solo" t="ឯកជនតែមួយ (គ្មានភ្នាក់ងារ)" d="ម្ចាស់ប្រមូលដោយខ្លួនឯង" />
        </div>
        <div className="form">
          <label className="f full">ឈ្មោះស្ថាប័ន / ម្ចាស់កម្ចី *<input className="inp" value={f.orgName} onChange={(e) => set("orgName", e.target.value)} required /></label>
          <label className="f">ឈ្មោះអ្នកគ្រប់គ្រង<input className="inp" value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
          <label className="f">លេខទូរស័ព្ទ<input className="inp" value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
          <label className="f full">អាសយដ្ឋាន<input className="inp" value={f.address} onChange={(e) => set("address", e.target.value)} /></label>
          <label className="f">ឈ្មោះអ្នកប្រើ (ចូលប្រើ) *<input className="inp" value={f.username} onChange={(e) => set("username", e.target.value)} required autoComplete="username" /></label>
          <label className="f">ពាក្យសម្ងាត់ (≥ ៦ តួ) *<input className="inp" type="password" value={f.password} onChange={(e) => set("password", e.target.value)} required autoComplete="new-password" /></label>
        </div>
        {err && <div className="badge red" style={{ whiteSpace: "normal" }}>{err}</div>}
        <button className="btn p" disabled={busy} style={{ justifyContent: "center" }}>{busy ? "កំពុងបង្កើត…" : "បង្កើតស្ថាប័ន"}</button>
        <div className="center mut">មានគណនីរួចហើយ? <Link href="/login">ចូលប្រើប្រាស់</Link></div>
      </form>
    </div>
  );
}
