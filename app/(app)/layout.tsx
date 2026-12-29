"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, Me, MeCtx, ToastCtx, usePending } from "@/lib/client";
import { ROLES } from "@/lib/util";

const TITLES: Record<string, string> = {
  "/dashboard": "ទំព័រដើម", "/collect": "ការប្រមូលប្រាក់", "/customers": "អតិថិជន", "/loans": "កម្ចី",
  "/payments": "ប្រវត្តិការបង់ប្រាក់", "/reports": "របាយការណ៍", "/staff": "សាខា និងបុគ្គលិក", "/settings": "ការកំណត់", "/admin": "អ្នកគ្រប់គ្រងប្រព័ន្ធ",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pend = usePending();
  const [me, setMe] = useState<Me | null>(null);
  const [toast, setToast] = useState<{ m: string; err: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    api<Me>("me").then((m) => {
      if (m.user.role === "super" && !location.pathname.startsWith("/admin")) { router.replace("/admin"); return; }
      setMe(m);
      if (m.org?.font) document.documentElement.style.setProperty("--font", `'${m.org.font}','Noto Sans Khmer','Khmer OS Battambang',system-ui,sans-serif`);
    }).catch(() => router.replace("/login"));
  }, [router]);
  useEffect(() => setOpen(false), [path]);

  const notify = useCallback((m: string, err = false) => {
    setToast({ m, err });
    setTimeout(() => setToast(null), err ? 5000 : 2600);
  }, []);

  if (!me) return <div className="auth"><div className="box center mut">កំពុងផ្ទុក…</div></div>;
  const r = me.user.role;
  const org = me.org;
  const nav: [string, string, string][] = r === "super" ? [["/admin", "🛡", "ស្ថាប័នទាំងអស់"]] : [
    ["/dashboard", "📊", "ទំព័រដើម"], ["/collect", "💵", "ការប្រមូលប្រាក់"], ["/customers", "👥", "អតិថិជន"],
    ["/loans", "📒", "កម្ចី"], ["/payments", "🧾", "ប្រវត្តិការបង់ប្រាក់"], ["/reports", "📑", "របាយការណ៍"],
  ];
  if (r === "owner" || (r === "manager" && org?.agent_mode === "agents")) {
    if (!(org?.mode === "single" && org?.agent_mode === "solo")) nav.push(["/staff", "🏢", org?.mode === "multi" ? "សាខា និងបុគ្គលិក" : "ភ្នាក់ងារ/បុគ្គលិក"]);
  }
  if (r === "owner") nav.push(["/settings", "⚙️", "ការកំណត់"]);
  const title = TITLES[Object.keys(TITLES).find((k) => path.startsWith(k)) || ""] || "";

  return (
    <MeCtx.Provider value={me}>
      <ToastCtx.Provider value={notify}>
        <div className="app">
          <aside className={"side" + (open ? " open" : "")}>
            <div className="brand">
              <div className="logo">{org?.logo ? <img src={org.logo} alt="" /> : (org?.name || "ក").slice(0, 1)}</div>
              <div><b>{org?.name || "Super Admin"}</b><small>ប្រព័ន្ធគ្រប់គ្រងកម្ចី</small></div>
            </div>
            <nav className="nav">
              {nav.map(([href, ic, label]) => (
                <Link key={href} href={href} className={path.startsWith(href) ? "on" : ""}><span>{ic}</span>{label}</Link>
              ))}
            </nav>
            <div className="foot">
              <div style={{ fontWeight: 700 }}>{me.user.name}</div>
              <div style={{ opacity: .7, marginBottom: 8 }}>{ROLES[r]}</div>
              <button className="btn sm" onClick={async () => { await api("auth/logout", { method: "POST", body: {} }); location.href = "/login"; }}>ចាកចេញ</button>
              <div style={{ opacity: .55, fontSize: 11.5, marginTop: 10 }}>Camtech · ខេមធិច</div>
            </div>
          </aside>
          <div className="main">
            <header className="top hide-print">
              <button className="btn menu-btn" onClick={() => setOpen(!open)} aria-label="ម៉ឺនុយ">☰</button>
              <h1>{title}</h1>
            </header>
            {pend > 0 && <div className="toploading" />}
            <main className="page">{children}</main>
          </div>
        </div>
        {toast && <div className={"toast" + (toast.err ? " err" : "")}>{toast.m}</div>}
      </ToastCtx.Provider>
    </MeCtx.Provider>
  );
}
