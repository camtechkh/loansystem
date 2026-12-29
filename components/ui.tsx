"use client";
import { ReactNode, useRef, useState } from "react";
import { exportPdf, exportPng, exportXlsx, resizePhoto } from "@/lib/export";
import { STATUS_COLOR, STATUS_LABEL, fdate, todayKH } from "@/lib/util";
import { useMe, useToast } from "@/lib/client";
import { Download, FileSpreadsheet, FileText, ImageIcon, Printer } from "./icons";

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"modal" + (wide ? " wide" : "")} role="dialog" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export const Badge = ({ c, children }: { c: string; children: ReactNode }) => <span className={"badge " + c}>{children}</span>;
export const StatusBadge = ({ s, days }: { s: string; days?: number }) => (
  <Badge c={STATUS_COLOR[s] || "gray"}>{STATUS_LABEL[s] || s}{s === "overdue" && days ? ` ${days} ថ្ងៃ` : ""}</Badge>
);

export function Avatar({ id, name, has, size = 34 }: { id: number; name: string; has: boolean; size?: number }) {
  const st = { width: size, height: size, fontSize: size * 0.42 };
  return has
    ? <img className="avatar" style={st} src={`/api/customers/${id}/photo`} alt={name} loading="lazy" />
    : <span className="avatar" style={st}>{(name || "?").trim().slice(0, 1)}</span>;
}

export function Field({ label, children, full }: { label: string; children: ReactNode; full?: boolean }) {
  return <label className={"f" + (full ? " full" : "")}>{label}{children}</label>;
}

export function PhotoInput({ value, onChange, existingId }: { value: string; onChange: (v: string, remove?: boolean) => void; existingId?: number | null }) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const src = value && value !== "__remove__" ? value : existingId && value !== "__remove__" ? `/api/customers/${existingId}/photo` : "";
  return (
    <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
      {src ? <img className="avatar" style={{ width: 72, height: 72 }} src={src} alt="" /> : <span className="avatar" style={{ width: 72, height: 72, fontSize: 28 }}>📷</span>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button type="button" className="btn sm" onClick={() => ref.current?.click()}>ជ្រើសរូបថត</button>
        {src && <button type="button" className="btn sm d" onClick={() => onChange("", true)}>លុបរូបថត</button>}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        try { onChange(await resizePhoto(f)); } catch (er: any) { toast(er.message, true); }
        e.target.value = "";
      }} />
    </div>
  );
}

export interface Col<T> {
  key: string; label: string;
  render?: (r: T, i: number) => ReactNode;
  text?: (r: T, i: number) => string | number; // សម្រាប់ Excel
  align?: "r" | "c";
  sum?: (r: T) => number; fmt?: (n: number) => string;
  noExport?: boolean;
}

/** តារាងរបាយការណ៍ ជាមួយប៊ូតុង ព្រីន / PNG / PDF / Excel */
export function ReportTable<T>({ title, sub, cols, rows, name, footerNote, landscape, children, empty, hideSheetHead }: {
  title: string; sub?: string; cols: Col<T>[]; rows: T[]; name: string; footerNote?: ReactNode; landscape?: boolean; children?: ReactNode; empty?: string; hideSheetHead?: boolean;
}) {
  const me = useMe();
  const toast = useToast();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState("");
  const [land, setLand] = useState(!!landscape);
  const hasSum = cols.some((c) => c.sum);
  const fileName = `${name}_${todayKH()}`;

  async function run(kind: string, fn: () => Promise<void>) {
    setBusy(kind);
    ref.current?.classList.add("exporting");
    try { await fn(); } catch (e: any) { toast(e.message || "បរាជ័យ", true); } finally { ref.current?.classList.remove("exporting"); setBusy(""); }
  }
  const xl = () => exportXlsx(fileName,
    cols.filter((c) => !c.noExport).map((c) => c.label),
    [
      ...rows.map((r, i) => cols.filter((c) => !c.noExport).map((c) => (c.text ? c.text(r, i) : c.sum ? c.sum(r) : ""))),
      ...(hasSum ? [cols.filter((c) => !c.noExport).map((c, i) => (i === 0 ? "សរុប" : c.sum ? rows.reduce((a, r) => a + c.sum!(r), 0) : ""))] : []),
    ], title);
  return (
    <div>
      <div className="bar hide-print">
        <button className="btn" onClick={() => window.print()}><Printer />ព្រីន</button>
        <LoadBtn disabled={!!busy} loading={busy === "png"} onClick={() => run("png", () => exportPng(ref.current!, fileName))}><ImageIcon />ទាញជា PNG</LoadBtn>
        <LoadBtn disabled={!!busy} loading={busy === "pdf"} onClick={() => run("pdf", () => exportPdf(ref.current!, fileName, land))}><FileText />ទាញជា PDF</LoadBtn>
        <LoadBtn disabled={!!busy} loading={busy === "xlsx"} onClick={() => run("xlsx", xl)}><FileSpreadsheet />Excel</LoadBtn>
        <label className="mut" style={{ display: "inline-flex", gap: 6, alignItems: "center", fontSize: 13 }}>
          <input type="checkbox" checked={land} onChange={(e) => setLand(e.target.checked)} /> PDF ផ្ដេក
        </label>
        {children}
      </div>
      <div className="sheet" ref={ref}>
        {!hideSheetHead && (
          <div className="rh">
            <div className="org">{me.org?.name}</div>
            <div className="sub">{me.org?.address}{me.org?.phone ? ` · ទូរស័ព្ទ ${me.org.phone}` : ""}</div>
            <div className="ttl">{title}</div>
            {sub && <div className="sub">{sub}</div>}
          </div>
        )}
        <div className="tbl-wrap" style={{ borderColor: "#cfd6e2" }}>
          <table className="t">
            <thead><tr>{cols.map((c) => <th key={c.key} className={(c.align || "") + (c.noExport ? " noexp" : "")}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>{cols.map((c) => <td key={c.key} className={(c.align || "") + (c.noExport ? " noexp" : "")}>{c.render ? c.render(r, i) : c.text ? c.text(r, i) : ""}</td>)}</tr>
              ))}
              {!rows.length && <tr><td colSpan={cols.length}><div className="empty">{empty || "មិនមានទិន្នន័យ"}</div></td></tr>}
            </tbody>
            {hasSum && rows.length > 0 && (
              <tfoot><tr>{cols.map((c, i) => (
                <td key={c.key} className={(c.align || "") + (c.noExport ? " noexp" : "")}>{i === 0 ? "សរុប" : c.sum ? (c.fmt || ((n) => n.toLocaleString("en-US")))(rows.reduce((a, r) => a + c.sum!(r), 0)) : ""}</td>
              ))}</tr></tfoot>
            )}
          </table>
        </div>
        {footerNote && <div style={{ marginTop: 10, fontSize: 13 }}>{footerNote}</div>}
        <div className="print-only" style={{ marginTop: 8, fontSize: 11, color: "#666" }}>បោះពុម្ពថ្ងៃ {fdate(todayKH())}</div>
      </div>
    </div>
  );
}

/** ប៊ូតុងទាញចេញសម្រាប់ធាតុ HTML ណាមួយ (កិច្ចសន្យា តារាងបង់ប្រាក់ …) */
export function ExportButtons({ target, name, landscape }: { target: React.RefObject<HTMLElement | null>; name: string; landscape?: boolean }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const run = async (k: string, fn: () => Promise<void>) => { setBusy(k); try { await fn(); } catch (e: any) { toast(e.message || "បរាជ័យ", true); } finally { setBusy(""); } };
  return (
    <>
      <button className="btn" onClick={() => window.print()}><Printer />ព្រីន</button>
      <LoadBtn disabled={!!busy} loading={busy === "png"} onClick={() => run("png", () => exportPng(target.current!, name))}><ImageIcon />PNG</LoadBtn>
      <LoadBtn disabled={!!busy} loading={busy === "pdf"} onClick={() => run("pdf", () => exportPdf(target.current!, name, landscape))}><FileText />PDF</LoadBtn>
    </>
  );
}

/** ជម្រើសច្រោះ សាខា + ភ្នាក់ងារ តាមរបៀបស្ថាប័ន និងតួនាទី */
export function OrgFilters({ branch, agent, setBranch, setAgent }: { branch: number; agent: number; setBranch: (n: number) => void; setAgent: (n: number) => void }) {
  const me = useMe();
  const showBranch = me.org?.mode === "multi" && me.user.role === "owner";
  const showAgent = me.org?.agent_mode === "agents" && me.user.role !== "agent";
  const agents = me.agents.filter((a) => !branch || a.branch_id === branch);
  return (
    <>
      {showBranch && (
        <select className="inp" value={branch} onChange={(e) => { setBranch(+e.target.value); setAgent(0); }}>
          <option value={0}>គ្រប់សាខា</option>
          {me.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}
      {showAgent && (
        <select className="inp" value={agent} onChange={(e) => setAgent(+e.target.value)}>
          <option value={0}>គ្រប់ភ្នាក់ងារ</option>
          {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      )}
    </>
  );
}


/** ប៊ូតុងមាន spinner ពេលកំពុងដំណើរការ */
export function LoadBtn({ loading, children, className = "btn", disabled, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button {...rest} className={className + (loading ? " loading" : "")} disabled={disabled || loading}>
      {loading && <span className="spin" aria-hidden />}{children}
    </button>
  );
}
