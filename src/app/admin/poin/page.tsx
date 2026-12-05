"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { AdminPage, AksiLaporan, PilihRentang, Stat, Tabel } from "@/components/admin";
import { Badge, Empty, Input, Spinner } from "@/components/ui";
import { angka, jam, tampilWa, tanggal, unduhCsv } from "@/lib/format";
import { rentangBulanIni, useMutasi, type Rentang } from "@/lib/report";

export default function LaporanPoin() {
  return <AdminPage title="Mutasi poin"><Isi /></AdminPage>;
}

function Isi() {
  const [r, setR] = useState<Rentang>(rentangBulanIni);
  const [q, setQ] = useState("");
  const data = useMutasi(r);

  const tampil = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digit = t.replace(/\D/g, "").replace(/^0/, "");
    return (data ?? []).filter(
      (m) => !t || m.nama.toLowerCase().includes(t) || (digit.length >= 3 && m.wa.includes(digit)) || m.nota.toLowerCase().includes(t),
    );
  }, [data, q]);
  const masuk = tampil.filter((m) => m.tipe === "tambah").reduce((s, m) => s + m.poin, 0);
  const keluar = tampil.filter((m) => m.tipe === "redeem").reduce((s, m) => s - m.poin, 0);

  const csv = () =>
    unduhCsv(`mutasi_poin_${r.dari}_${r.sampai}.csv`, [
      ["Tanggal", "Jam", "No Nota", "Nama", "No WA", "Jenis", "Keterangan", "Poin", "Saldo", "No Bukti Redeem"],
      ...tampil.map((m) => [
        tanggal(m.createdAt), jam(m.createdAt), m.nota, m.nama, m.wa, m.tipe === "tambah" ? "Tambah" : "Redeem",
        m.keterangan, m.poin, m.saldo, m.buktiRedeem ?? "",
      ]),
    ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PilihRentang value={r} onChange={setR} />
        <AksiLaporan onCsv={csv} />
      </div>

      {!data ? <Spinner /> : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Stat label="Poin diberikan" value={angka(masuk)} />
            <Stat label="Poin ditukar" value={angka(keluar)} sub={`${tampil.filter((m) => m.tipe === "redeem").length} kali redeem`} />
            <Stat label="Pelanggan" value={angka(new Set(tampil.map((m) => m.wa)).size)} />
          </div>

          <div className="no-print relative max-w-sm">
            <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter nama, nomor WA, atau nota" className="h-9 pl-9 text-sm" />
          </div>

          {tampil.length === 0 ? <Empty title="Tidak ada mutasi poin" /> : (
            <Tabel>
              <thead><tr><th>Tanggal</th><th>No nota</th><th>Customer</th><th>Keterangan</th><th>Bukti redeem</th><th className="r">Poin</th><th className="r">Saldo</th></tr></thead>
              <tbody>
                {tampil.map((m) => (
                  <tr key={m.id}>
                    <td className="tnum whitespace-nowrap text-ink-2">{tanggal(m.createdAt)} {jam(m.createdAt)}</td>
                    <td className="tnum whitespace-nowrap">{m.nota}</td>
                    <td className="whitespace-nowrap">{m.nama} <span className="tnum text-ink-3">· {tampilWa(m.wa)}</span></td>
                    <td className="max-w-[220px] truncate text-ink-2">
                      {m.tipe === "redeem" && <Badge tone="brass">Redeem</Badge>} {m.keterangan}
                    </td>
                    <td className="tnum">{m.buktiRedeem || <span className="text-ink-3">-</span>}</td>
                    <td className={`r ${m.poin > 0 ? "text-pos" : "text-neg"}`}>{m.poin > 0 ? "+" : "−"}{angka(Math.abs(m.poin))}</td>
                    <td className="r">{angka(m.saldo)}</td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          )}
        </>
      )}
    </div>
  );
}
