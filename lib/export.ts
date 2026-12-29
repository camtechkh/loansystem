"use client";
// ទាញចេញជា PNG / PDF / Excel ពីធាតុ HTML ឬទិន្នន័យតារាង

async function nodeToPng(el: HTMLElement, scale = 2) {
  const { toPng } = await import("html-to-image");
  // រង់ចាំ font ផ្ទុកចប់
  try { await (document as any).fonts?.ready; } catch {}
  return toPng(el, { pixelRatio: scale, backgroundColor: "#ffffff", cacheBust: true, style: { margin: "0" } });
}

function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

export async function exportPng(el: HTMLElement, name: string) {
  download(await nodeToPng(el, 2), name.replace(/\.png$/i, "") + ".png");
}

export async function exportPdf(el: HTMLElement, name: string, landscape = false) {
  const { jsPDF } = await import("jspdf");
  const png = await nodeToPng(el, 2);
  const img = new Image();
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("រូបភាពបរាជ័យ")); img.src = png; });
  const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
  const m = 8; // គែម
  const w = pw - m * 2;
  const h = (img.height * w) / img.width;
  const usable = ph - m * 2;
  let y = 0, page = 0;
  // កាត់រូបជាបន្ទះៗ តាមទំព័រ
  const sliceH = Math.floor((usable / h) * img.height);
  while (y < img.height) {
    const c = document.createElement("canvas");
    const sh = Math.min(sliceH, img.height - y);
    c.width = img.width; c.height = sh;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, y, img.width, sh, 0, 0, img.width, sh);
    if (page > 0) pdf.addPage();
    pdf.addImage(c.toDataURL("image/jpeg", 0.92), "JPEG", m, m, w, (sh * w) / img.width);
    y += sh; page++;
  }
  pdf.save(name.replace(/\.pdf$/i, "") + ".pdf");
}

export async function exportXlsx(name: string, head: string[], rows: (string | number)[][], sheet = "របាយការណ៍") {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
  ws["!cols"] = head.map((h, i) => ({ wch: Math.min(40, Math.max(String(h).length + 4, ...rows.map((r) => String(r[i] ?? "").length + 2))) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheet.slice(0, 31));
  XLSX.writeFile(wb, name.replace(/\.xlsx$/i, "") + ".xlsx");
}

/** បង្រួមរូបថតទៅ 360px (JPEG) ដើម្បីរក្សាទុកក្នុងមូលដ្ឋានទិន្នន័យ */
export function resizePhoto(file: File, size = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = () => reject(new Error("មិនអាចអានរូបថតបានទេ"));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ឯកសារមិនមែនជារូបភាព"));
      img.onload = () => {
        const s = Math.min(img.width, img.height);
        const c = document.createElement("canvas");
        c.width = c.height = size;
        c.getContext("2d")!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
        resolve(c.toDataURL("image/jpeg", 0.8));
      };
      img.src = fr.result as string;
    };
    fr.readAsDataURL(file);
  });
}
