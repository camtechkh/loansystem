"use client";
import { api, useApi, useToast } from "@/lib/client";
import { Badge } from "@/components/ui";
import { fdate } from "@/lib/util";

export default function Admin() {
  const toast = useToast();
  const { data, reload, loading } = useApi<any[]>("admin/orgs");
  const tot = (k: string) => (data || []).reduce((a, o) => a + (o[k] || 0), 0);
  async function toggle(o: any) {
    try { await api(`admin/orgs/${o.id}`, { method: "PUT", body: { active: !o.active } }); toast("បានធ្វើបច្ចុប្បន្នភាព"); reload(); } catch (e: any) { toast(e.message, true); }
  }
  async function seed() {
    if (!confirm("បង្កើតស្ថាប័នគំរូ ៣ ប្រភេទ (ឯកជនតែមួយ / មានភ្នាក់ងារ / ច្រើនសាខា) ជាមួយទិន្នន័យកម្ចី? ពាក្យសម្ងាត់ម្ចាស់ = 123456")) return;
    try { const r = await api("admin/orgs/seed", { method: "POST", body: {} }); toast(r.made.length ? `បានបង្កើតស្ថាប័នគំរូ ${r.made.length}` : "ស្ថាប័នគំរូមានរួចហើយ"); reload(); } catch (e: any) { toast(e.message, true); }
  }
  async function clear() {
    if (!confirm("លុបស្ថាប័នគំរូទាំងអស់ និងទិន្នន័យទាំងអស់របស់ពួកគេ? ស្ថាប័នពិតមិនត្រូវលុបទេ។")) return;
    try { const r = await api("admin/orgs/clear", { method: "POST", body: {} }); toast(`បានលុបស្ថាប័នគំរូ ${r.orgs}`); reload(); } catch (e: any) { toast(e.message, true); }
  }
  if (loading && !data) return <div className="empty">កំពុងផ្ទុក…</div>;
  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="bar"><button className="btn p" onClick={seed}>🧪 បង្កើតស្ថាប័នគំរូ (៣ ប្រភេទ)</button><button className="btn" onClick={clear}>🗑 លុបស្ថាប័នគំរូ</button></div>
      <div className="grid g4">
        <div className="kpi"><div className="l">ស្ថាប័នសរុប</div><div className="v">{(data || []).length}</div></div>
        <div className="kpi blue"><div className="l">អ្នកប្រើប្រាស់</div><div className="v">{tot("users")}</div></div>
        <div className="kpi gold"><div className="l">អតិថិជន</div><div className="v">{tot("customers")}</div></div>
        <div className="kpi red"><div className="l">កម្ចី</div><div className="v">{tot("loans")}</div></div>
      </div>
      <div className="tbl-wrap"><table className="t"><thead><tr><th>ស្ថាប័ន</th><th>ម្ចាស់ (username)</th><th>គំរូ</th><th className="c">សាខា</th><th className="c">អ្នកប្រើ</th><th className="c">អតិថិជន</th><th className="c">កម្ចី</th><th>បង្កើតនៅ</th><th>ស្ថានភាព</th><th></th></tr></thead>
        <tbody>{(data || []).map((o) => (
          <tr key={o.id}><td><b>{o.name}</b>{o.demo && <> <Badge c="blue">គំរូ</Badge></>}</td><td>{o.owner_user}</td><td>{o.mode === "multi" ? "ច្រើនសាខា" : "សាខាតែមួយ"} · {o.agent_mode === "agents" ? "មានភ្នាក់ងារ" : "ឯកជន"}</td>
            <td className="c">{o.branches}</td><td className="c">{o.users}</td><td className="c">{o.customers}</td><td className="c">{o.loans}</td><td>{fdate(String(o.created_at).slice(0, 10))}</td>
            <td>{o.active ? <Badge c="green">ដំណើរការ</Badge> : <Badge c="red">ផ្អាក</Badge>}</td>
            <td><button className={"btn sm" + (o.active ? " d" : "")} onClick={() => toggle(o)}>{o.active ? "ផ្អាក" : "បើកវិញ"}</button></td></tr>))}</tbody></table></div>
    </div>
  );
}
