"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { KeyRound, LogOut } from "@/components/icons";
import { LoadBtn } from "@/components/ui";

export default function Login() {
  const [u, setU] = useState(""); const [p, setP] = useState(""); const [code, setCode] = useState(""); const [need, setNeed] = useState(false);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const r = await api("auth/login", { body: { username: u, password: p, code } });
      if (r.need2fa) { setNeed(true); setBusy(false); return; }
      location.href = r.role === "super" ? "/admin" : "/dashboard";
    } catch (x: any) { setErr(x.message); setBusy(false); }
  }
  return (
    <div className="auth">
      <form className="box grid" onSubmit={go}>
        <div><h1>ប្រព័ន្ធគ្រប់គ្រងកម្ចី</h1><div className="mut">ចូលប្រើប្រាស់ជាមួយគណនីរបស់អ្នក</div></div>
        {!need ? (<>
          <label className="f">ឈ្មោះអ្នកប្រើ<input className="inp" value={u} onChange={(e) => setU(e.target.value)} autoFocus autoComplete="username" /></label>
          <label className="f">ពាក្យសម្ងាត់<input className="inp" type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" /></label>
        </>) : (
          <label className="f"><span className="ic-t"><KeyRound />កូដ 2FA ពី Authenticator (៦ ខ្ទង់)</span>
            <input className="inp" inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} autoFocus autoComplete="one-time-code" style={{ fontSize: 22, letterSpacing: 8, textAlign: "center" }} /></label>
        )}
        {err && <div className="badge red" style={{ whiteSpace: "normal" }}>{err}</div>}
        <LoadBtn className="btn p" loading={busy} style={{ justifyContent: "center" }}>{busy ? "កំពុងចូល…" : need ? "បញ្ជាក់កូដ" : "ចូលប្រើប្រាស់"}</LoadBtn>
        {need && <button type="button" className="btn sm" onClick={() => { setNeed(false); setCode(""); setErr(""); }}><LogOut />ត្រឡប់ក្រោយ</button>}
        <div className="center mut">មិនទាន់មានគណនី? <Link href="/register">បង្កើតស្ថាប័នថ្មី</Link></div>
      </form>
    </div>
  );
}
