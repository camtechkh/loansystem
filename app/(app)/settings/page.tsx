"use client";
import { useEffect, useState } from "react";
import { api, useApi, useMe, useToast } from "@/lib/client";
import { Field, LoadBtn } from "@/components/ui";
import { resizePhoto } from "@/lib/export";
import { FONTS, fdate } from "@/lib/util";

export default function Settings() {
  const me = useMe(); const toast = useToast();
  const [o, setO] = useState<any>(me.org);
  const [busy, setBusy] = useState(false);
  const [act, setAct] = useState("");
  const hol = useApi<any[]>("holidays");
  const [hd, setHd] = useState(""); const [hn, setHn] = useState("");
  useEffect(() => { document.documentElement.style.setProperty("--font", `'${o.font}','Noto Sans Khmer',system-ui,sans-serif`); }, [o.font]);
  const set = (k: string, v: any) => setO((s: any) => ({ ...s, [k]: v }));
  async function save() {
    setBusy(true);
    try { await api("org", { method: "PUT", body: o }); toast("បានរក្សាទុក — សូមផ្ទុកទំព័រឡើងវិញដើម្បីឃើញការផ្លាស់ប្ដូរទាំងអស់"); setTimeout(() => location.reload(), 900); } catch (e: any) { toast(e.message, true); setBusy(false); }
  }
  async function seed() {
    if (!confirm("បង្កើតអតិថិជន ១៦ នាក់ + កម្ចី + ការបង់ប្រាក់គំរូ សម្រាប់សាកល្បង?")) return;
    setBusy(true); setAct("seed");
    try { const r = await api("seed", { method: "POST", body: {} }); toast(`បានបង្កើតទិន្នន័យគំរូ ${r.customers} នាក់`); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); setAct(""); }
  }
  async function clearSeed() {
    if (!confirm("លុបទិន្នន័យគំរូទាំងអស់ (អតិថិជន កម្ចី ការបង់ប្រាក់ ភ្នាក់ងារ និងសាខាគំរូ)? ទិន្នន័យពិតរបស់អ្នកមិនត្រូវលុបទេ។")) return;
    setBusy(true); setAct("clear");
    try { const r = await api("seed-clear", { method: "POST", body: {} }); toast(`បានលុបទិន្នន័យគំរូ ${r.customers} នាក់`); } catch (e: any) { toast(e.message, true); } finally { setBusy(false); setAct(""); }
  }
  async function addHol() {
    if (!hd) return;
    try { await api("holidays", { body: { hdate: hd, name: hn } }); setHd(""); setHn(""); hol.reload(); } catch (e: any) { toast(e.message, true); }
  }
  return (
    <div className="grid" style={{ gap: 16, maxWidth: 900 }}>
      <div className="card">
        <h2>ព័ត៌មានស្ថាប័ន</h2>
        <div className="form">
          <Field label="ឈ្មោះស្ថាប័ន / ម្ចាស់កម្ចី" full><input className="inp" value={o.name} onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="អាសយដ្ឋាន" full><input className="inp" value={o.address} onChange={(e) => set("address", e.target.value)} /></Field>
          <Field label="លេខទូរស័ព្ទ"><input className="inp" value={o.phone} onChange={(e) => set("phone", e.target.value)} /></Field>
          <Field label="តេលេក្រាម (Telegram)"><input className="inp" value={o.telegram} onChange={(e) => set("telegram", e.target.value)} /></Field>
          <div className="full" style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <div className="logo" style={{ width: 56, height: 56 }}>{o.logo ? <img src={o.logo} alt="" /> : o.name.slice(0, 1)}</div>
            <label className="btn sm">រូបសញ្ញា (Logo)<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { set("logo", await resizePhoto(f, 200)); } catch (x: any) { toast(x.message, true); } }} /></label>
            {o.logo && <button className="btn sm d" onClick={() => set("logo", "")}>លុប</button>}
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
      <div className="card">
        <h2>ម៉ូតអក្សរខ្មែរ</h2>
        <div className="bar">{FONTS.map((f) => <button key={f} className={"btn" + (o.font === f ? " p" : "")} style={{ fontFamily: `'${f}'` }} onClick={() => set("font", f)}>{f}</button>)}</div>
        <div className="muted-box" style={{ fontSize: 18, fontFamily: `'${o.font}'` }}>ប្រព័ន្ធគ្រប់គ្រងកម្ចី — ការប្រាក់ ១២៣,៤៥៦៧៨៩ ៛ · The quick brown fox</div>
      </div>
      <div className="bar"><button className="btn p" disabled={busy} onClick={save}>រក្សាទុកការកំណត់</button><LoadBtn loading={act === "seed"} disabled={busy} onClick={seed}>{act === "seed" ? "កំពុងបញ្ចូល…" : "🧪 បញ្ចូលទិន្នន័យគំរូ (សាខា ភ្នាក់ងារ អតិថិជន)"}</LoadBtn><LoadBtn loading={act === "clear"} disabled={busy} onClick={clearSeed}>{act === "clear" ? "កំពុងលុប…" : "🗑 លុបទិន្នន័យគំរូ"}</LoadBtn></div>
      <div className="card">
        <h2>ថ្ងៃឈប់សម្រាកជាតិ (ប្រើក្នុងការគណនាថ្ងៃបង់ "ដកថ្ងៃបុណ្យជាតិ")</h2>
        <div className="bar"><input className="inp" type="date" value={hd} onChange={(e) => setHd(e.target.value)} /><input className="inp" placeholder="ឈ្មោះថ្ងៃឈប់" value={hn} onChange={(e) => setHn(e.target.value)} style={{ flex: 1 }} /><button className="btn p" onClick={addHol}>បន្ថែម</button></div>
        <div className="tbl-wrap" style={{ maxHeight: 360 }}><table className="t"><tbody>
          {(hol.data || []).map((h) => <tr key={h.id}><td style={{ width: 170 }}>{fdate(h.hdate, true)}</td><td>{h.name}</td><td style={{ width: 70 }}><button className="btn sm d" onClick={async () => { await api(`holidays/${h.id}`, { method: "DELETE" }); hol.reload(); }}>លុប</button></td></tr>)}
        </tbody></table></div>
        <div className="mut" style={{ marginTop: 8, fontSize: 13 }}>បញ្ជីដំបូងជាថ្ងៃឈប់ឆ្នាំ ២០២៦ ពីឯកសារ Excel របស់អ្នក។ សូមបន្ថែមថ្ងៃឈប់ឆ្នាំបន្ទាប់ មុនបង្កើតកម្ចីដែលប្រើ "ដកថ្ងៃបុណ្យជាតិ"។</div>
      </div>
    </div>
  );
}
