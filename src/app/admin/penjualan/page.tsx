"use client";
import { useMemo, useState } from "react";
import { AdminPage, AksiLaporan, PilihRentang, Stat, Tabel } from "@/components/admin";
import { Empty, Segmented, Spinner } from "@/components/ui";
import { jam, rupiah, tampilWa, tanggal, unduhCsv } from "@/lib/format";
import { kunciHari, rentangHariIni, useOrderLunas, type Rentang } from "@/lib/report";

export default function LaporanPenjualan() {
  return <AdminPage title="Laporan penjualan"><Isi /></AdminPage>;
}

function Isi() {
  const [r, setR] = useState<Rentang>(rentangHariIni);
  const [mode, setMode] = useState<"detail" | "harian">("detail");
  const orders = useOrderLunas(r);

  const total = (orders ?? []).reduce((t, o) => t + o.total, 0);
  const diskon = (orders ?? []).reduce((t, o) => t + o.diskon, 0);
  const harian = useMemo(() => {
    const m = new Map<string, { n: number; total: number }>();
    (orders ?? []).forEach((o) => {
      const k = kunciHari(o);
      const h = m.get(k) ?? { n: 0, total: 0 };
      h.n++; h.total += o.total;
      m.set(k, h);
    });
    return [...m.entries()];
  }, [orders]);

  const csv = () => {
    if (!orders) return;
    unduhCsv(`penjualan_${r.dari}_${r.sampai}.csv`, [
      ["Tanggal", "Jam", "No Nota", "Nama Customer", "No WA", "No Meja", "Sales", "Layanan", "Subtotal", "Diskon", "Kode Unik", "Total"],
      ...orders.map((o) => [
        tanggal(o.paidAt), jam(o.paidAt), o.nota ?? "", o.nama, o.wa, o.meja, o.salesNama,
        o.items.map((i) => `${i.nama} x${i.qty}`).join(", "), o.subtotal, o.diskon, o.kodeUnik, o.total,
      ]),
      ["", "", "", "", "", "", "", "TOTAL", "", diskon, "", total],
    ]);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PilihRentang value={r} onChange={setR} />
        <AksiLaporan onCsv={csv} />
      </div>
      <p className="hidden text-sm print:block">Periode {tanggal(new Date(r.dari))} s/d {tanggal(new Date(r.sampai))}</p>

      {!orders ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Stat label="Total penjualan" value={rupiah(total)} />
            <Stat label="Jumlah nota" value={String(orders.length)} sub={orders.length ? `rata-rata ${rupiah(total / orders.length)}` : undefined} />
            <Stat label="Potongan voucher" value={rupiah(diskon)} />
          </div>

          <div className="no-print">
            <Segmented value={mode} onChange={setMode} options={[{ value: "detail", label: "Per nota" }, { value: "harian", label: "Per tanggal" }]} />
          </div>

          {orders.length === 0 ? <Empty title="Tidak ada penjualan di periode ini" /> : mode === "detail" ? (
            <Tabel>
              <thead><tr><th>Tanggal</th><th>No nota</th><th>Customer</th><th>No WA</th><th>Meja</th><th>Layanan</th><th className="r">Total</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="tnum whitespace-nowrap text-ink-2">{tanggal(o.paidAt)} {jam(o.paidAt)}</td>
                    <td className="tnum whitespace-nowrap">{o.nota}</td>
                    <td>{o.nama}</td>
                    <td className="tnum whitespace-nowrap text-ink-2">{tampilWa(o.wa)}</td>
                    <td className="whitespace-nowrap">{o.meja} <span className="text-ink-3">· {o.salesNama}</span></td>
                    <td className="max-w-[240px] truncate text-ink-2">{o.items.map((i) => (i.qty > 1 ? `${i.nama} ×${i.qty}` : i.nama)).join(", ")}</td>
                    <td className="r">{rupiah(o.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={6}>Total {orders.length} nota</td><td className="r">{rupiah(total)}</td></tr></tfoot>
            </Tabel>
          ) : (
            <Tabel>
              <thead><tr><th>Tanggal</th><th className="r">Jumlah nota</th><th className="r">Total</th></tr></thead>
              <tbody>
                {harian.map(([k, h]) => (
                  <tr key={k}><td>{tanggal(new Date(k), { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</td><td className="r">{h.n}</td><td className="r">{rupiah(h.total)}</td></tr>
                ))}
              </tbody>
              <tfoot><tr><td>Total</td><td className="r">{orders.length}</td><td className="r">{rupiah(total)}</td></tr></tfoot>
            </Tabel>
          )}
        </>
      )}
    </div>
  );
}
