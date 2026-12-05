"use client";
import { Download, Printer } from "lucide-react";
import { adminNav } from "@/lib/nav";
import { useStaff } from "@/lib/useStaff";
import { isoHari } from "@/lib/format";
import { rentangBulanIni, rentangHariIni, type Rentang } from "@/lib/report";
import { StaffShell } from "./StaffShell";
import { Button, Card, cx, Input, Spinner } from "./ui";

export function AdminPage({
  title, actions, children,
}: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const { staff, loading, keluar } = useStaff("admin");
  return (
    <StaffShell nav={adminNav} staff={staff} onLogout={keluar} title={title} actions={actions}>
      {loading ? <Spinner /> : children}
    </StaffShell>
  );
}

export function PilihRentang({ value, onChange }: { value: Rentang; onChange: (r: Rentang) => void }) {
  const kemarin = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return isoHari(d); })();
  const tujuhHari = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return isoHari(d); })();
  const preset: { label: string; r: Rentang }[] = [
    { label: "Hari ini", r: rentangHariIni() },
    { label: "Kemarin", r: { dari: kemarin, sampai: kemarin } },
    { label: "7 hari", r: { dari: tujuhHari, sampai: isoHari() } },
    { label: "Bulan ini", r: rentangBulanIni() },
  ];
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2">
        <Input type="date" value={value.dari} max={value.sampai} onChange={(e) => onChange({ ...value, dari: e.target.value })} className="h-9 w-[150px] text-sm" />
        <span className="text-sm text-ink-3">s/d</span>
        <Input type="date" value={value.sampai} min={value.dari} onChange={(e) => onChange({ ...value, sampai: e.target.value })} className="h-9 w-[150px] text-sm" />
      </div>
      <div className="flex flex-wrap gap-1">
        {preset.map((p) => {
          const on = p.r.dari === value.dari && p.r.sampai === value.sampai;
          return (
            <button
              key={p.label}
              onClick={() => onChange(p.r)}
              className={cx("h-9 rounded-lg px-3 text-sm transition-colors duration-150", on ? "bg-espresso text-cream" : "text-ink-2 hover:bg-raised")}
            >
              {p.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function AksiLaporan({ onCsv }: { onCsv: () => void }) {
  return (
    <div className="no-print flex gap-2">
      <Button variant="secondary" size="sm" onClick={onCsv}><Download size={16} strokeWidth={1.5} /> CSV</Button>
      <Button variant="secondary" size="sm" onClick={() => window.print()} className="hidden sm:inline-flex">
        <Printer size={16} strokeWidth={1.5} /> Cetak
      </Button>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-ink-3">{label}</p>
      <p className="tnum mt-2 text-[28px] font-medium leading-none">{value}</p>
      {sub && <p className="tnum mt-2 text-[13px] text-ink-3">{sub}</p>}
    </Card>
  );
}

/** Tabel laporan: header lengket, angka rata kanan, baris ringkas */
export function Tabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[640px] text-sm [&_td]:px-4 [&_td]:py-2.5 [&_th]:px-4 [&_th]:py-2.5 [&_th]:text-left [&_th]:font-medium [&_th]:text-ink-3 [&_thead]:bg-raised/60 [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tfoot]:border-t [&_tfoot]:border-line [&_tfoot]:font-medium [&_.r]:text-right [&_.r]:tabular-nums">
        {children}
      </table>
    </div>
  );
}
