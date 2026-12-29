import { neon } from "@neondatabase/serverless";

type G = typeof globalThis & { __pg?: any; __schemaReady?: Promise<void> };
const g = globalThis as G;

async function pglite() {
  if (!g.__pg) {
    const { PGlite } = await import("@electric-sql/pglite");
    g.__pg = new PGlite(process.env.PGLITE_DIR || "memory://");
  }
  return g.__pg;
}

/** ដំណើរការ SQL ជាមួយ parameters ($1,$2…) ហើយត្រឡប់ជួរដេក */
export async function q<T = any>(text: string, params: any[] = []): Promise<T[]> {
  if (process.env.DEV_PGLITE) {
    const db = await pglite();
    const r = await db.query(text, params);
    return r.rows as T[];
  }
  if (!process.env.DATABASE_URL) throw new Error("មិនទាន់កំណត់ DATABASE_URL (Neon)");
  const sql = neon(process.env.DATABASE_URL);
  return (await sql(text, params)) as unknown as T[];
}

export async function exec(text: string) {
  // ដំណើរការ DDL ច្រើនឃ្លា (ដោយបំបែកតាម ;)
  for (const stmt of text.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await q(stmt);
}
