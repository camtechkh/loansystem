import { q } from "./db";
import { ensureSchema } from "./schema";
import { loadLoans } from "./service";
import { tgSend, esc } from "./telegram";
import { money, fdate, todayKH } from "./util";
import type { Session } from "./auth";

/** សង្ខេបប្រចាំថ្ងៃសម្រាប់ស្ថាប័នមួយ (HTML សម្រាប់ Telegram) */
export async function dailySummary(orgId: number, orgName: string): Promise<string> {
  const today = todayKH();
  const s: Session = { uid: 0, org: orgId, role: "owner", branch: null, name: "system" };
  const list = (await loadLoans(s, { asOf: today })).filter((l) => !l.closed);
  const lines: string[] = [`📊 <b>${esc(orgName)}</b>`, `សង្ខេបប្រចាំថ្ងៃ ${esc(fdate(today))}`, ""];
  for (const c of ["USD", "KHR"]) {
    const ls = list.filter((l) => l.params.currency === c);
    if (!ls.length) continue;
    const t = (a: any) => a.principal + a.interest + a.fee;
    const due = ls.filter((l) => l.dueToday.count > 0);
    const late = ls.filter((l) => l.overdueCount > 0);
    lines.push(`<b>${c === "USD" ? "ដុល្លារ ($)" : "រៀល (៛)"}</b>`);
    lines.push(`• ត្រូវប្រមូលថ្ងៃនេះ: ${due.length} នាក់ — ${money(due.reduce((a, l) => a + t(l.dueToday), 0), c)}`);
    lines.push(`• ហួសកំណត់: ${late.length} នាក់ — ${money(late.reduce((a, l) => a + t(l.late), 0), c)}`);
    lines.push(`• ប្រាក់ដើមនៅខាងក្រៅ: ${money(ls.reduce((a, l) => a + l.principalLeft, 0), c)}`);
    const worst = [...late].sort((a, b) => b.overdueDays - a.overdueDays).slice(0, 5);
    for (const l of worst) lines.push(`   ⚠️ ${esc(l.customer_name)} — ហួស ${l.overdueDays} ថ្ងៃ — ${money(t(l.late), c)}`);
    lines.push("");
  }
  if (lines.length <= 3) lines.push("គ្មានកម្ចីកំពុងដំណើរការ");
  return lines.join("\n");
}

/** Vercel Cron៖ ផ្ញើសង្ខេបប្រចាំថ្ងៃទៅគ្រប់ស្ថាប័នដែលបើក Telegram */
export async function runDailyAlerts() {
  await ensureSchema();
  const orgs = await q<any>("SELECT id,name,tg_token,tg_chat FROM orgs WHERE active AND tg_daily AND tg_token<>'' AND tg_chat<>''");
  let sent = 0;
  for (const o of orgs) {
    try {
      const r = await tgSend(o.tg_token, o.tg_chat, await dailySummary(o.id, o.name));
      if (r.ok) sent++;
    } catch { /* ignore */ }
  }
  return { ok: true, orgs: orgs.length, sent };
}
