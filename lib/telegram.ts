import { q } from "./db";

export const esc = (s: any) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** ផ្ញើសារទៅ Telegram (មិន throw — ត្រឡប់ {ok,error}) */
export async function tgSend(token: string, chat: string, html: string): Promise<{ ok: boolean; error?: string }> {
  if (!token || !chat) return { ok: false, error: "មិនទាន់កំណត់ Bot Token ឬ Chat ID" };
  try {
    const r = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: html, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(6000),
    });
    const j: any = await r.json().catch(() => ({}));
    return j.ok ? { ok: true } : { ok: false, error: j.description || `HTTP ${r.status}` };
  } catch (e: any) {
    return { ok: false, error: e?.message || "ភ្ជាប់ Telegram មិនបាន" };
  }
}

/** ជូនដំណឹងស្ថាប័ន តាម event (loan | pay) — មិនរំខានដំណើរការមេ */
export async function tgNotify(orgId: number, ev: "loan" | "pay", html: string) {
  try {
    const o = (await q<any>("SELECT tg_token,tg_chat,tg_on_loan,tg_on_pay FROM orgs WHERE id=$1", [orgId]))[0];
    if (!o || !o.tg_token || !o.tg_chat) return;
    if (ev === "loan" && !o.tg_on_loan) return;
    if (ev === "pay" && !o.tg_on_pay) return;
    await tgSend(o.tg_token, o.tg_chat, html);
  } catch { /* ignore */ }
}
