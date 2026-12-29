"use client";
import { useEffect, useRef, useState } from "react";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { Field, LoadBtn } from "@/components/ui";
import { Bell, Database, Download, FlaskConical, Palette, Send, Settings as SetIc, Trash2, Upload, CalendarDays } from "@/components/icons";
import { resizePhoto } from "@/lib/export";
import { FONTS, fdate } from "@/lib/util";

const PALS: [string, string, string][] = [
  ["ocean", "ខៀវសមុទ្រ", "#2563eb"], ["emerald", "បៃតងត្បូង", "#059669"], ["violet", "ស្វាយ", "#7c3aed"],
  ["rose", "ក្រហមផ្កាឈូក", "#e11d48"], ["amber", "ទឹកក្រូច", "#d97706"], ["slate", "ប្រផេះ", "#475569"],
];
const TABS: [string, string, any][] = [
  ["info", "ទូទៅ", SetIc], ["look", "រូបរាង & ពណ៌", Palette], ["tg", "Telegram Alert", Bell],
  ["bk", "Backup / Restore", Database], ["demo", "ទិន្នន័យគំរូ", FlaskConical], ["hol", "ថ្ងៃឈប់សម្រាក", CalendarDays],
];

export default function Settings() {
  const me = useMe(); const toast = useToast();
  const [tab, setTab] = useState("info");
  const [o, setO] = useState<any>(me.org);
  const [act, setAct] = useState("");
  const set = (k: string, v: any) => setO((s: any) => ({ ...s, [k]: v }));
  const run = async (k: string, fn: () => Promise<any>) => { setAct(k); try { await fn(); } catch (e: any) { toast(e.message, true); } finally { setAct(""); } };
  useEffect(() => { document.documentElement.setAttribute("data-pal", o.theme || "ocean"); }, [o.theme]);
  const save = () => run("save", async () => {
    await api("org", { method: "PUT", body: o });
    toast("បានរក្សាទុក"); setTimeout(() => location.reload(), 700);
  });
  const SaveBar = () => <div className="bar" style={{ marginTop: 4 }}><LoadBtn className="btn p" loading={act === "save"} onClick={save}>រក្សាទុកការកំណត់</LoadBtn></div>;

  // Telegram
  const tg = useApi<any>("alerts");
  const [tgf, setTgf] = useState<any>({ token: "", chat: "", on_loan: true, on_pay: true, daily: true });
  useEffect(() => { if (tg.data) setTgf((f: any) => ({ ...f, chat: tg.data.chat, on_loan: tg.data.on_loan, on_pay: tg.data.on_pay, daily: tg.data.daily })); }, [tg.data]);

  // Backup
  const fileRef = useRef<HTMLInputElement>(null);
  async function doBackup() {
    const d = await api("backup");
    const blob = new Blob([JSON.stringify(d)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `backup-${(o.name || "loan").replace(/[^\p{L}\p{N}]+/gu, "-")}-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(a.href);
  }
  async function doRestore(f: File) {
    if (!confirm("ការ Restore នឹងជំនួសទិន្នន័យទាំងអស់ក្នុងស្ថាប័ននេះ (អតិថិជន កម្ចី ការបង់ប្រាក់ សាខា បុគ្គលិក ចំណូលចំណាយ) ដោយទិន្នន័យក្នុងឯកសារ។ បន្តដែរឬទេ?")) return;
    const d = JSON.parse(await f.text());
    const r = await api("backup", { method: "POST", body: d });
    toast(`Restore រួច៖ អតិថិជន ${r.customers} · កម្ចី ${r.loans} · ការបង់ ${r.payments}`); setTimeout(() => location.reload(), 1200);
  }

  // គំរូ
  const seed = () => { if (!confirm("បង្កើតអតិថិជន ១៦ នាក់ + កម្ចី + ការបង់ប្រាក់គំរូ សម្រាប់សាកល្បង?")) return; run("seed", async () => { const r = await api("seed", { method: "POST", body: {} }); toast(`បានបង្កើតទិន្នន័យគំរូ ${r.customers} នាក់`); }); };
  const clearSeed = () => { if (!confirm("លុបទិន្នន័យគំរូទាំងអស់? ទិន្នន័យពិតរបស់អ្នកមិនត្រូវលុបទេ។")) return; run("clear", async () => { const r = await api("seed-clear", { method: "POST", body: {} }); toast(`បានលុបទិន្នន័យគំរូ ${r.customers} នាក់`); }); };

  // បុណ្យជាតិ
  const hol = useApi<any[]>("holidays");
  const [hd, setHd] = useState(""); const [hn, setHn] = useState("");
  async function addHol() { if (!hd) return; try { await api("holidays", { body: { hdate: hd, name: hn } }); setHd(""); setHn(""); hol.reload(); } catch (e: any) { toast(e.message, true); } }

  return (
    <div style={{ maxWidth: 940 }}>
      <div className="tabs">{TABS.map(([k, l, Ic]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><span className="ic-t"><Ic />{l}</span></button>)}</div>

      {tab === "info" && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="card">
            <h2>ព័ត៌មានស្ថាប័ន</h2>
            <div className="form">
              <Field label="ឈ្មោះស្ថាប័ន / ម្ចាស់កម្ចី" full><input className="inp" value={o.name} onChange={(e) => set("name", e.target.value)} /></Field>
              <Field label="អាសយដ្ឋាន" full><input className="inp" value={o.address} onChange={(e) => set("address", e.target.value)} /></Field>
              <Field label="លេខទូរស័ព្ទ"><input className="inp" value={o.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
              <Field label="តេលេក្រាម (បង្ហាញលើឯកសារ)"><input className="inp" value={o.telegram} onChange={(e) => set("telegram", e.target.value)} /></Field>
              <div className="full" style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div className="logo" style={{ width: 56, height: 56 }}>{o.logo ? <img src={o.logo} alt="" /> : o.name.slice(0, 1)}</div>
                <label className="btn sm"><Upload />រូបសញ្ញា (Logo)<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { set("logo", await resizePhoto(f, 200)); } catch (x: any) { toast(x.message, true); } }} /></label>
                {o.logo && <button className="btn sm d" onClick={() => set("logo", "")}><Trash2 />លុប</button>}
              </div>
            </div>
          </div>
          <div className="card">
            <h2>គំរូប្រើប្រាស់</h2>
            <div className="form">
              <Field label="ប្រភេទអាជីវកម្ម"><select className="inp" value={o.mode} onChange={(e) => set("mode", e.target.value)}><option value="single">អាជីវកម្មតែមួយ (គ្មានសាខា)</option><option value="multi">កម្ចីច្រើនសាខា</option></select></Field>
              <Field label="ភ្នាក់ងារ"><select className="inp" value={o.agent_mode} onChange={(e) => set("agent_mode", e.target.value)}><option value="agents">មានភ្នាក់ងារប្រមូល</option><option value="solo">ឯកជនតែមួយ (គ្មានភ្នាក់ងារ)</option></select></Field>
            </div>
            <div className="muted-box" style={{ marginTop: 10 }}>ការប្ដូរគំរូមិនលុបទិន្នន័យទេ គ្រាន់តែលាក់/បង្ហាញជួរសាខា និងភ្នាក់ងារ។</div>
          </div>
          <SaveBar />
        </div>
      )}

      {tab === "look" && (
        <div className="grid" style={{ gap: 16 }}>
          <div className="card">
            <h2>ពណ៌ប្រព័ន្ធ</h2>
            <div className="pal">{PALS.map(([k, l, c]) => <button key={k} className={o.theme === k ? "on" : ""} onClick={() => set("theme", k)}><i style={{ background: c }} />{l}</button>)}</div>
            <div className="muted-box" style={{ marginTop: 10 }}>ឃើញលទ្ធផលភ្លាមៗ។ ចុច "រក្សាទុក" ដើម្បីប្រើជាអចិន្ត្រៃយ៍សម្រាប់អ្នកប្រើទាំងអស់។ ប្រព័ន្ធតាមដាន Dark mode ដោយស្វ័យប្រវត្តិតាម browser។</div>
          </div>
          <div className="card">
            <h2>ម៉ូតអក្សរខ្មែរ</h2>
            <div className="bar">{FONTS.map((f) => <button key={f} className={"btn" + (o.font === f ? " p" : "")} style={{ fontFamily: `'${f}'` }} onClick={() => set("font", f)}>{f}</button>)}</div>
            <div className="muted-box" style={{ fontSize: 18, fontFamily: `'${o.font}'` }}>ប្រព័ន្ធគ្រប់គ្រងកម្ចី — ការប្រាក់ ១២៣,៤៥៦៧៨៩ ៛ · The quick brown fox</div>
          </div>
          <SaveBar />
        </div>
      )}

      {tab === "tg" && (
        <div className="card">
          <h2 className="ic-t"><Bell />ជូនដំណឹងស្វ័យប្រវត្តិទៅ Telegram</h2>
          <div className="muted-box" style={{ marginBottom: 12, lineHeight: 1.8 }}>
            ១. បើក Telegram រក <b>@BotFather</b> → ផ្ញើ <code>/newbot</code> → ចម្លង <b>Bot Token</b>។<br />
            ២. បង្កើត Group (ឬប្រើ chat ផ្ទាល់ខ្លួន) បន្ថែម Bot ចូល ហើយផ្ញើសារមួយ។ រក <b>Chat ID</b> តាម <b>@userinfobot</b> ឬ <b>@RawDataBot</b> (Group ជាលេខអវិជ្ជមាន ដូច <code>-100123…</code>)។<br />
            ៣. បញ្ចូលខាងក្រោម ចុច "សាកល្បងផ្ញើ" ហើយ "រក្សាទុក"។
          </div>
          <div className="form">
            <Field label={`Bot Token ${tg.data?.has_token ? `(មានរួច ${tg.data.token_hint} — ទុកទទេបើមិនប្ដូរ)` : ""}`} full><input className="inp" type="password" value={tgf.token} onChange={(e) => setTgf({ ...tgf, token: e.target.value })} placeholder="123456789:AAH…" autoComplete="off" /></Field>
            <Field label="Chat ID" full><input className="inp" value={tgf.chat} onChange={(e) => setTgf({ ...tgf, chat: e.target.value })} placeholder="-1001234567890" /></Field>
            <label className="full" style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={tgf.on_loan} onChange={(e) => setTgf({ ...tgf, on_loan: e.target.checked })} />ជូនដំណឹងពេលមានកម្ចីថ្មី</label>
            <label className="full" style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={tgf.on_pay} onChange={(e) => setTgf({ ...tgf, on_pay: e.target.checked })} />ជូនដំណឹងពេលទទួលប្រាក់ / បង់ផ្ដាច់</label>
            <label className="full" style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={tgf.daily} onChange={(e) => setTgf({ ...tgf, daily: e.target.checked })} />សង្ខេបប្រចាំថ្ងៃ (ត្រូវប្រមូល / ហួសកំណត់) ម៉ោង ៨ ព្រឹក</label>
          </div>
          {!tg.data?.cron && <div className="muted-box" style={{ marginTop: 10, color: "var(--red)" }}>សម្រាប់សង្ខេបប្រចាំថ្ងៃស្វ័យប្រវត្តិ ត្រូវដាក់ env <b>CRON_SECRET</b> (អក្សរចៃដន្យ) ក្នុង Vercel ហើយ Redeploy។ សារ "កម្ចីថ្មី/ទទួលប្រាក់" ដំណើរការដោយមិនចាំបាច់។</div>}
          <div className="acts" style={{ justifyContent: "flex-start", flexWrap: "wrap" }}>
            <LoadBtn className="btn p" loading={act === "tgsave"} onClick={() => run("tgsave", async () => { await api("alerts", { method: "PUT", body: tgf }); toast("បានរក្សាទុក"); setTgf({ ...tgf, token: "" }); tg.reload(); })}>រក្សាទុក</LoadBtn>
            <LoadBtn loading={act === "tgtest"} onClick={() => run("tgtest", async () => { await api("alerts/test", { method: "POST", body: { token: tgf.token, chat: tgf.chat } }); toast("បានផ្ញើសារសាកល្បង — សូមមើល Telegram"); })}><Send />សាកល្បងផ្ញើ</LoadBtn>
            <LoadBtn loading={act === "tgnow"} onClick={() => run("tgnow", async () => { await api("alerts/daily-now", { method: "POST", body: {} }); toast("បានផ្ញើសង្ខេបថ្ងៃនេះ"); })}><Bell />ផ្ញើសង្ខេបថ្ងៃនេះឥឡូវ</LoadBtn>
          </div>
        </div>
      )}

      {tab === "bk" && (
        <div className="card">
          <h2 className="ic-t"><Database />Backup / Restore ទិន្នន័យ</h2>
          <div className="muted-box" style={{ marginBottom: 12 }}>Backup ជាឯកសារ JSON មួយ មានអតិថិជន កម្ចី ការបង់ប្រាក់ សាខា បុគ្គលិក ចំណូលចំណាយ និងថ្ងៃឈប់។ សូមរក្សាទុកក្នុងកន្លែងសុវត្ថិភាព ព្រោះមានពាក្យសម្ងាត់ (hash) របស់អ្នកប្រើ។ ដោយសារកម្រិតរបស់ Vercel ឯកសារ Restore មិនគួរលើស ~4MB (រូបថតច្រើនធ្វើឲ្យធំ)។</div>
          <div className="bar">
            <LoadBtn className="btn p" loading={act === "bk"} onClick={() => run("bk", doBackup)}><Download />ទាញយក Backup ឥឡូវ</LoadBtn>
            <LoadBtn loading={act === "rs"} onClick={() => fileRef.current?.click()}><Upload />Restore ពីឯកសារ</LoadBtn>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run("rs", () => doRestore(f)); }} />
          </div>
        </div>
      )}

      {tab === "demo" && (
        <div className="card">
          <h2 className="ic-t"><FlaskConical />ទិន្នន័យគំរូ (សម្រាប់សាកល្បង)</h2>
          <div className="muted-box" style={{ marginBottom: 12 }}>បង្កើតអតិថិជន ១៦ នាក់ ជាមួយកម្ចី និងប្រវត្តិបង់ប្រាក់ (បើជ្រើសច្រើនសាខា នឹងមានសាខា និងភ្នាក់ងារគំរូផង)។ ប៊ូតុងលុប លុបតែទិន្នន័យគំរូ ទិន្នន័យពិតនៅដដែល។</div>
          <div className="bar">
            <LoadBtn className="btn p" loading={act === "seed"} disabled={!!act} onClick={seed}><FlaskConical />{act === "seed" ? "កំពុងបញ្ចូល…" : "បញ្ចូលទិន្នន័យគំរូ"}</LoadBtn>
            <LoadBtn loading={act === "clear"} disabled={!!act} onClick={clearSeed}><Trash2 />{act === "clear" ? "កំពុងលុប…" : "លុបទិន្នន័យគំរូ"}</LoadBtn>
          </div>
        </div>
      )}

      {tab === "hol" && (
        <div className="card">
          <h2>ថ្ងៃឈប់សម្រាកជាតិ (ប្រើក្នុងការគណនាថ្ងៃបង់ "ដកថ្ងៃបុណ្យជាតិ")</h2>
          <div className="bar"><input className="inp" type="date" value={hd} onChange={(e) => setHd(e.target.value)} /><input className="inp" placeholder="ឈ្មោះថ្ងៃឈប់" value={hn} onChange={(e) => setHn(e.target.value)} style={{ flex: 1 }} /><button className="btn p" onClick={addHol}>បន្ថែម</button></div>
          <div className="tbl-wrap" style={{ maxHeight: 360 }}><table className="t"><tbody>
            {(hol.data || []).map((h) => <tr key={h.id}><td style={{ width: 170 }}>{fdate(h.hdate, true)}</td><td>{h.name}</td><td style={{ width: 70 }}><button className="btn sm d" onClick={async () => { await api(`holidays/${h.id}`, { method: "DELETE" }); hol.reload(); }}><Trash2 /></button></td></tr>)}
          </tbody></table></div>
          <div className="mut" style={{ marginTop: 8, fontSize: 13 }}>បញ្ជីដំបូងជាថ្ងៃឈប់ឆ្នាំ ២០២៦ ពីឯកសារ Excel របស់អ្នក។ សូមបន្ថែមថ្ងៃឈប់ឆ្នាំបន្ទាប់ មុនបង្កើតកម្ចីដែលប្រើ "ដកថ្ងៃបុណ្យជាតិ"។</div>
        </div>
      )}
    </div>
  );
}
