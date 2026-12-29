"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";

export default function Login() {
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try { const r = await api("auth/login", { body: { username: u, password: p } }); location.href = r.role === "super" ? "/admin" : "/dashboard"; }
    catch (x: any) { setErr(x.message); setBusy(false); }
  }
  return (
    <div className="auth">
      <form className="box grid" onSubmit={go}>
        <div><h1>ប្រព័ន្ធគ្រប់គ្រងកម្ចី</h1><div className="mut">ចូលប្រើប្រាស់ជាមួយគណនីរបស់អ្នក</div></div>
        <label className="f">ឈ្មោះអ្នកប្រើ<input className="inp" value={u} onChange={(e) => setU(e.target.value)} autoFocus autoComplete="username" /></label>
        <label className="f">ពាក្យសម្ងាត់<input className="inp" type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" /></label>
        {err && <div className="badge red" style={{ whiteSpace: "normal" }}>{err}</div>}
        <button className="btn p" disabled={busy} style={{ justifyContent: "center" }}>{busy ? "កំពុងចូល…" : "ចូលប្រើប្រាស់"}</button>
        <div className="center mut">មិនទាន់មានគណនី? <Link href="/register">បង្កើតស្ថាប័នថ្មី</Link></div>
      </form>
    </div>
  );
}
