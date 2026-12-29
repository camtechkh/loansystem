"use client";
import { useState } from "react";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { Badge, Field, LoadBtn } from "@/components/ui";
import { KeyRound, Lock, ShieldCheck } from "@/components/icons";
import { ROLES } from "@/lib/util";

export default function Account() {
  const me = useMe(); const toast = useToast();
  const { data, reload } = useApi<any>("security");
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  const [code, setCode] = useState(""); const [busy, setBusy] = useState("");
  const [pw, setPw] = useState({ old: "", new: "", new2: "" });
  const [dis, setDis] = useState({ password: "", code: "" }); const [showDis, setShowDis] = useState(false);
  const run = async (k: string, fn: () => Promise<any>) => { setBusy(k); try { await fn(); } catch (e: any) { toast(e.message, true); } finally { setBusy(""); } };
  return (
    <div className="grid" style={{ gap: 16, maxWidth: 760 }}>
      <div className="card">
        <h2 className="ic-t"><ShieldCheck />គណនីរបស់ខ្ញុំ</h2>
        <div className="stat-row"><span>ឈ្មោះ</span><b>{me.user.name}</b></div>
        <div className="stat-row"><span>ឈ្មោះអ្នកប្រើ</span><b>{data?.username}</b></div>
        <div className="stat-row"><span>តួនាទី</span><b>{ROLES[me.user.role]}</b></div>
      </div>

      <div className="card">
        <h2 className="ic-t"><KeyRound />ការផ្ទៀងផ្ទាត់ ២ ជាន់ (2FA) {data?.totp_on ? <Badge c="green">បើកហើយ</Badge> : <Badge c="gray">មិនទាន់បើក</Badge>}</h2>
        <div className="muted-box" style={{ marginBottom: 12 }}>ប្រើកម្មវិធី Google Authenticator, Microsoft Authenticator ឬ Authy។ ពេលចូលប្រព័ន្ធ ត្រូវបញ្ចូលកូដ ៦ ខ្ទង់បន្ថែមពីលើពាក្យសម្ងាត់។</div>
        {!data?.totp_on && !setup && (
          <LoadBtn className="btn p" loading={busy === "setup"} onClick={() => run("setup", async () => setSetup(await api("security/2fa/setup", { method: "POST", body: {} })))}>ចាប់ផ្ដើមបើក 2FA</LoadBtn>
        )}
        {!data?.totp_on && setup && (
          <div className="grid" style={{ gap: 12 }}>
            <div>១. ស្កេន QR នេះក្នុងកម្មវិធី Authenticator៖</div>
            <div className="qr"><img src={setup.qr} alt="QR 2FA" width={220} height={220} /></div>
            <div className="mut" style={{ fontSize: 13 }}>ឬបញ្ចូលកូដដោយដៃ៖ <b style={{ userSelect: "all", letterSpacing: 1 }}>{setup.secret}</b></div>
            <div>២. បញ្ចូលកូដ ៦ ខ្ទង់ដែលកម្មវិធីបង្ហាញ៖</div>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="inp" style={{ maxWidth: 180, textAlign: "center", letterSpacing: 6, fontSize: 18 }} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
              <LoadBtn className="btn p" loading={busy === "en"} onClick={() => run("en", async () => { await api("security/2fa/enable", { method: "POST", body: { code } }); toast("បានបើក 2FA"); setSetup(null); setCode(""); reload(); })}>បញ្ជាក់ និងបើក</LoadBtn>
            </div>
          </div>
        )}
        {data?.totp_on && (
          <div className="grid" style={{ gap: 10 }}>
            {!showDis ? <button className="btn d" style={{ justifySelf: "start" }} onClick={() => setShowDis(true)}>បិទ 2FA</button> : (
              <div className="form">
                <Field label="ពាក្យសម្ងាត់"><input className="inp" type="password" value={dis.password} onChange={(e) => setDis({ ...dis, password: e.target.value })} /></Field>
                <Field label="កូដ 2FA បច្ចុប្បន្ន"><input className="inp" inputMode="numeric" maxLength={6} value={dis.code} onChange={(e) => setDis({ ...dis, code: e.target.value.replace(/\D/g, "") })} /></Field>
                <div className="full" style={{ display: "flex", gap: 8 }}>
                  <LoadBtn className="btn d" loading={busy === "dis"} onClick={() => run("dis", async () => { await api("security/2fa/disable", { method: "POST", body: dis }); toast("បានបិទ 2FA"); setShowDis(false); setDis({ password: "", code: "" }); reload(); })}>បញ្ជាក់បិទ</LoadBtn>
                  <button className="btn" onClick={() => setShowDis(false)}>បោះបង់</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="ic-t"><Lock />ប្ដូរពាក្យសម្ងាត់</h2>
        <div className="form">
          <Field label="ពាក្យសម្ងាត់បច្ចុប្បន្ន" full><input className="inp" type="password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} autoComplete="current-password" /></Field>
          <Field label="ពាក្យសម្ងាត់ថ្មី (≥ ៦ តួ)"><input className="inp" type="password" value={pw.new} onChange={(e) => setPw({ ...pw, new: e.target.value })} autoComplete="new-password" /></Field>
          <Field label="បញ្ជាក់ពាក្យសម្ងាត់ថ្មី"><input className="inp" type="password" value={pw.new2} onChange={(e) => setPw({ ...pw, new2: e.target.value })} autoComplete="new-password" /></Field>
        </div>
        <div className="acts"><LoadBtn className="btn p" loading={busy === "pw"} onClick={() => run("pw", async () => {
          if (pw.new !== pw.new2) throw new Error("ពាក្យសម្ងាត់ថ្មីមិនដូចគ្នា");
          await api("security/password", { method: "POST", body: pw }); toast("បានប្ដូរពាក្យសម្ងាត់"); setPw({ old: "", new: "", new2: "" });
        })}>ប្ដូរពាក្យសម្ងាត់</LoadBtn></div>
      </div>
    </div>
  );
}
