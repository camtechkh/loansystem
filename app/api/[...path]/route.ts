import { NextRequest, NextResponse } from "next/server";
import { ApiError, handle } from "@/lib/api";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function run(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  try {
    let body: any = null;
    if (req.method !== "GET" && req.method !== "DELETE") {
      try { body = await req.json(); } catch { body = {}; }
    }
    const res = await handle(req.method, path, new URL(req.url), body, await getSession());
    if (res instanceof Response) return res;
    return NextResponse.json(res ?? { ok: true });
  } catch (e: any) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "កំហុសប្រព័ន្ធ៖ " + (e?.message || "មិនស្គាល់") }, { status: 500 });
  }
}
export { run as GET, run as POST, run as PUT, run as DELETE };
