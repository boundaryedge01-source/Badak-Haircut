import { Timestamp } from "firebase/firestore";

export const rupiah = (n: number) =>
  "Rp" + Math.round(n || 0).toLocaleString("id-ID");

export const angka = (n: number) => Math.round(n || 0).toLocaleString("id-ID");

/** 0812-3456-789 / +62 812... / 62812... → 62812... */
export function normalisasiWa(input: string): string {
  let d = (input || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d;
}

export const waValid = (wa: string) => /^628\d{7,12}$/.test(wa);

export function tampilWa(wa: string) {
  if (!wa) return "-";
  const lokal = wa.startsWith("62") ? "0" + wa.slice(2) : wa;
  return lokal.replace(/(\d{4})(\d{4})(\d+)/, "$1-$2-$3");
}

type TS = Timestamp | Date | undefined | null;
const toDate = (t: TS) => (t ? (t instanceof Date ? t : t.toDate()) : null);

export function tanggal(t: TS, opts?: Intl.DateTimeFormatOptions) {
  const d = toDate(t);
  if (!d) return "-";
  return d.toLocaleDateString("id-ID", opts ?? { day: "numeric", month: "short", year: "numeric" });
}

export function jam(t: TS) {
  const d = toDate(t);
  return d ? d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) : "-";
}

export function tanggalJam(t: TS) {
  return `${tanggal(t)} ${jam(t)}`;
}

/** yyyy-mm-dd dalam zona lokal, untuk input type=date */
export function isoHari(d = new Date()) {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
}

export function awalHari(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function akhirHari(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999);
}

export function kodeNotaHari(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

export function unduhCsv(namaFile: string, baris: (string | number)[][]) {
  const csv = baris
    .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";"))
    .join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = namaFile;
  a.click();
  URL.revokeObjectURL(a.href);
}
