"use client";
import Link from "next/link";
import { useApi, useMe } from "@/lib/client";
import { fdate, money, num, curName } from "@/lib/util";
import { AlertTriangle, Banknote, CalendarDays, Landmark } from "@/components/icons";

export default function Dashboard() {
  const me = useMe();
  const { data: d, loading, err } = useApi<any>("dashboard");
  if (loading && !d) return <div className="empty">កំពុងផ្ទុក…</div>;
  if (err) return <div className="badge red">{err}</div>;
  if (!d) return null;
  const curs = ["USD", "KHR"].filter((c) => d.kpi[c].loans > 0 || d.kpi[c].collectedMonth > 0);
  const show = curs.length ? curs : ["USD"];
  return (
    <div className="grid" style={{ gap: 18 }}>
      <div className="muted-box">ថ្ងៃនេះ៖ <b>{fdate(d.today, true)}</b> · អតិថិជនសរុប <b>{d.customers}</b> នាក់ · {me.org?.mode === "multi" ? "ច្រើនសាខា" : "សាខាតែមួយ"} · {me.org?.agent_mode === "agents" ? "មានភ្នាក់ងារ" : "ឯកជនតែមួយ"}</div>
      {!d.customers && (
        <div className="card">មិនទាន់មានទិន្នន័យ។ <Link href="/customers">បន្ថែមអតិថិជនដំបូង</Link>
          {me.user.role === "owner" && <> ឬចូលទៅ <Link href="/settings">ការកំណត់ → បង្កើតទិន្នន័យគំរូ</Link> ដើម្បីសាកល្បងប្រព័ន្ធ។</>}</div>
      )}
      {show.map((c) => {
        const k = d.kpi[c];
        return (
          <div key={c} className="grid" style={{ gap: 12 }}>
            <h2 style={{ fontSize: 17 }}>រូបិយប័ណ្ណ៖ {curName(c)} ({c})</h2>
            <div className="grid g4">
              <div className="kpi"><div className="ic"><Landmark size={20} /></div><div className="l">ប្រាក់កម្ចីនៅខាងក្រៅ (ប្រាក់ដើមនៅសល់)</div><div className="v">{money(k.outstanding, c)}</div><div className="s">{k.active} កម្ចីកំពុងដំណើរការ / សរុប {k.loans}</div></div>
              <div className="kpi blue"><div className="ic"><CalendarDays size={20} /></div><div className="l">ត្រូវប្រមូលថ្ងៃនេះ</div><div className="v">{money(k.dueTodayAmount, c)}</div><div className="s">{k.dueTodayCount} នាក់</div></div>
              <div className="kpi red"><div className="ic"><AlertTriangle size={20} /></div><div className="l">ហួសកំណត់ (ជំពាក់)</div><div className="v">{money(k.overdueAmount, c)}</div><div className="s">{k.overdueCount} នាក់</div></div>
              <div className="kpi gold"><div className="ic"><Banknote size={20} /></div><div className="l">ប្រមូលបានខែនេះ</div><div className="v">{money(k.collectedMonth, c)}</div><div className="s">ថ្ងៃនេះ {money(k.collectedToday, c)} · ចំណូល (ការប្រាក់+សេវា) {money(k.incomeMonth, c)}</div></div>
            </div>
          </div>
        );
      })}
      <div className="grid g2">
        {show.map((c) => {
          const s: number[] = d.series[c]; const mx = Math.max(1, ...s);
          return (
            <div className="card" key={c}>
              <h2>ប្រាក់ប្រមូលបាន ៦ ខែចុងក្រោយ ({c})</h2>
              <div className="bars">
                {s.map((v, i) => (
                  <div className="col" key={i}>
                    <small>{v ? (c === "KHR" ? Math.round(v / 1000).toLocaleString() + "k" : v.toLocaleString()) : ""}</small>
                    <div className="bar-i" style={{ height: `${(v / mx) * 100}%` }} />
                    <small>{d.months[i].slice(5)}/{d.months[i].slice(2, 4)}</small>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        <div className="card">
          <h2>អតិថិជនហួសកំណត់យូរជាងគេ</h2>
          {d.top.length ? (
            <div className="tbl-wrap"><table className="t">
              <thead><tr><th>អតិថិជន</th>{me.org?.agent_mode === "agents" && <th>ភ្នាក់ងារ</th>}<th className="r">ជំពាក់</th><th className="r">ថ្ងៃ</th></tr></thead>
              <tbody>{d.top.map((t: any) => (
                <tr key={t.id}><td><Link href={`/loans/${t.id}`}>{t.customer_name}</Link></td>
                  {me.org?.agent_mode === "agents" && <td>{t.agent_name || "—"}</td>}
                  <td className="r">{money(t.amount, t.currency)}</td><td className="r"><span className="badge red">{t.overdueDays}</span></td></tr>
              ))}</tbody></table></div>
          ) : <div className="empty">គ្មានអតិថិជនហួសកំណត់ 🎉</div>}
        </div>
      </div>
    </div>
  );
}
