"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

let pending = 0;
const bump = (d: number) => { pending = Math.max(0, pending + d); if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("api-busy", { detail: pending })); };
/** ចំនួនសំណើកំពុងដំណើរការ (សម្រាប់របារ loading ខាងលើ) */
export function usePending() {
  const [n, setN] = useState(0);
  useEffect(() => { const h = (e: any) => setN(e.detail); window.addEventListener("api-busy", h); return () => window.removeEventListener("api-busy", h); }, []);
  return n;
}

export async function api<T = any>(path: string, opt: { method?: string; body?: any } = {}): Promise<T> {
  bump(1);
  try { return await api0<T>(path, opt); } finally { bump(-1); }
}

async function api0<T = any>(path: string, opt: { method?: string; body?: any } = {}): Promise<T> {
  const res = await fetch("/api/" + path.replace(/^\//, ""), {
    method: opt.method || (opt.body ? "POST" : "GET"),
    headers: opt.body ? { "Content-Type": "application/json" } : undefined,
    body: opt.body ? JSON.stringify(opt.body) : undefined,
    cache: "no-store",
  });
  let data: any = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !location.pathname.startsWith("/login") && !location.pathname.startsWith("/register")) location.href = "/login";
    throw new Error(data?.error || `កំហុស (${res.status})`);
  }
  return data as T;
}

/** ទាញទិន្នន័យ (GET) ហើយ refresh ពេលប្ដូរ path */
export function useApi<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(!!path);
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    setLoading(true);
    try {
      const d = await api<T>(path);
      if (n === seq.current) { setData(d); setErr(""); }
    } catch (e: any) { if (n === seq.current) setErr(e.message); }
    finally { if (n === seq.current) setLoading(false); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { data, err, loading, reload: load, setData };
}

export interface Me {
  user: { uid: number; org: number; role: "super" | "owner" | "manager" | "agent"; branch: number | null; name: string };
  org: { id: number; name: string; address: string; phone: string; telegram: string; logo: string; mode: "single" | "multi"; agent_mode: "agents" | "solo"; font: string; theme: string; tg_set: boolean; tg_on_loan: boolean; tg_on_pay: boolean; tg_daily: boolean } | null;
  branches: { id: number; name: string }[];
  agents: { id: number; name: string; branch_id: number | null }[];
}
export const MeCtx = createContext<Me | null>(null);
export const useMe = () => useContext(MeCtx)!;

type ToastFn = (msg: string, err?: boolean) => void;
export const ToastCtx = createContext<ToastFn>(() => {});
export const useToast = () => useContext(ToastCtx);

export function qs(o: Record<string, any>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) if (v !== "" && v != null && v !== 0) p.set(k, String(v));
  const s = p.toString();
  return s ? "?" + s : "";
}
