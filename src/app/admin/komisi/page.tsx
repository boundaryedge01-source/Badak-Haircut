"use client";
import { useMemo, useState } from "react";
import { AdminPage, AksiLaporan, PilihRentang, Stat, Tabel } from "@/components/admin";
import { Card, Empty, Segmented, Select, Spinner } from "@/components/ui";
import { angka, rupiah, tanggal, unduhCsv } from "@/lib/format";
import { rekapKomisi, rentangHariIni, useOrderLunas, type Rentang } from "@/lib/report";

export default function LaporanKomisi() {
  return <AdminPage title="Laporan komisi sales"><Isi /></AdminPage>;
}

function Isi() {
  const [r, setR] = useState<Rentang>(rentangHariIni);
  const [sales, setSales] = useState("");
  const [mode, setMode] = useState<"jasa" | "hari">("jasa");
  const orders = useOrderLunas(r);
  const rekap = useMemo(() => rekapKomisi(orders ?? []), [orders]);
  const tampil = sales ? rekap.filter((x) => x.kode === sales) : rekap;
  const totalJual = tampil.reduce((t, x) => t + x.penjualan, 0);
  const totalKomisi = tampil.reduce((t, x) => t + x.komisi, 0);

  const csv = () => {
    const rows: (string | number)[][] = [["Kode Sales", "Nama Sales", "Tanggal / Jasa", "Qty", "Nilai Penjualan", "Komisi"]];
    tampil.forEach((s) => {
      if (mode === "jasa") s.perJasa.forEach((j) => rows.push([s.kode, s.nama, j.nama, j.qty, j.nilai, j.komisi]));
      else s.perHari.forEach((h, k) => rows.push([s.kode, s.nama, k, h.qty, h.penjualan, h.komisi]));
      rows.push([s.kode, s.nama, "SUBTOTAL", "", s.penjualan, s.komisi]);
    });
    rows.push(["", "", "TOTAL", "", totalJual, totalKomisi]);
    unduhCsv(`komisi_${mode}_${r.dari}_${r.sampai}.csv`, rows);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PilihRentang value={r} onChange={setR} />
        <AksiLaporan onCsv={csv} />
      </div>
      <p className="text-[13px] text-ink-3">
        Komisi dihitung dari nominal tetap per jasa × jumlah, sesuai komisi yang berlaku saat transaksi. Nilai penjualan memakai harga normal sebelum voucher.
      </p>

      {!orders ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Stat label="Nilai penjualan jasa" value={rupiah(totalJual)} />
            <Stat label="Total komisi" value={rupiah(totalKomisi)} />
            <Stat label="Sales aktif" value={String(tampil.length)} />
          </div>

          <div className="no-print flex flex-wrap items-center gap-3">
            <Select value={sales} onChange={(e) => setSales(e.target.value)} className="h-9 w-56 text-sm">
              <option value="">Semua sales</option>
              {rekap.map((s) => <option key={s.kode} value={s.kode}>{s.kode} · {s.nama}</option>)}
            </Select>
            <Segmented value={mode} onChange={setMode} options={[{ value: "jasa", label: "Per jasa" }, { value: "hari", label: "Per tanggal" }]} />
          </div>

          {tampil.length === 0 ? <Empty title="Belum ada komisi di periode ini" /> : (
            <div className="space-y-5">
              {tampil.map((s) => (
                <section key={s.kode} className="break-inside-avoid">
                  <Card className="mb-2 flex flex-wrap items-baseline justify-between gap-3 px-5 py-4">
                    <div>
                      <p className="font-medium">{s.nama}</p>
                      <p className="tnum text-[13px] text-ink-3">Kode {s.kode} · {s.transaksi} nota</p>
                    </div>
                    <div className="tnum flex gap-6 text-right text-sm">
                      <div><p className="text-ink-3">Penjualan</p><p className="font-medium">{rupiah(s.penjualan)}</p></div>
                      <div><p className="text-ink-3">Komisi</p><p className="font-medium text-brass-ink">{rupiah(s.komisi)}</p></div>
                    </div>
                  </Card>
                  <Tabel>
                    {mode === "jasa" ? (
                      <>
                        <thead><tr><th>Jasa</th><th className="r">Qty</th><th className="r">Nilai penjualan</th><th className="r">Komisi</th></tr></thead>
                        <tbody>
                          {[...s.perJasa.values()].sort((a, b) => b.nilai - a.nilai).map((j) => (
                            <tr key={j.nama}><td>{j.nama}</td><td className="r">{angka(j.qty)}</td><td className="r">{rupiah(j.nilai)}</td><td className="r">{rupiah(j.komisi)}</td></tr>
                          ))}
                        </tbody>
                      </>
                    ) : (
                      <>
                        <thead><tr><th>Tanggal</th><th className="r">Jasa terjual</th><th className="r">Nilai penjualan</th><th className="r">Komisi</th></tr></thead>
                        <tbody>
                          {[...s.perHari.entries()].map(([k, h]) => (
                            <tr key={k}><td>{tanggal(new Date(k), { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</td><td className="r">{angka(h.qty)}</td><td className="r">{rupiah(h.penjualan)}</td><td className="r">{rupiah(h.komisi)}</td></tr>
                          ))}
                        </tbody>
                      </>
                    )}
                    <tfoot><tr><td>Subtotal</td><td /><td className="r">{rupiah(s.penjualan)}</td><td className="r">{rupiah(s.komisi)}</td></tr></tfoot>
                  </Tabel>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
