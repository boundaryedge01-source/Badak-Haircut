"use client";
import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { Search } from "lucide-react";
import { db } from "@/lib/firebase";
import { angka, jam, tampilWa, tanggal, unduhCsv } from "@/lib/format";
import type { Customer, MutasiPoin } from "@/lib/types";
import { AdminPage, AksiLaporan, Tabel } from "@/components/admin";
import { Empty, Input, Sheet, Spinner } from "@/components/ui";

export default function Pelanggan() {
  return <AdminPage title="Pelanggan"><Isi /></AdminPage>;
}

function Isi() {
  const [list, setList] = useState<Customer[] | null>(null);
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState<Customer | null>(null);

  useEffect(() => {
    getDocs(query(collection(db, "customers"), orderBy("terakhirDatang", "desc"))).then((s) =>
      setList(s.docs.map((d) => d.data() as Customer)),
    );
  }, []);

  const tampil = useMemo(() => {
    const t = q.trim().toLowerCase();
    const digit = t.replace(/\D/g, "").replace(/^0/, "");
    return (list ?? []).filter((c) => !t || c.nama.toLowerCase().includes(t) || (digit.length >= 3 && c.wa.includes(digit)));
  }, [list, q]);

  const csv = () =>
    unduhCsv("pelanggan.csv", [
      ["Nama", "No WA", "Saldo Poin", "Kunjungan", "Terakhir Datang"],
      ...tampil.map((c) => [c.nama, c.wa, c.poin, c.kunjungan, tanggal(c.terakhirDatang)]),
    ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau nomor WA" className="h-9 pl-9 text-sm" />
        </div>
        <AksiLaporan onCsv={csv} />
      </div>
      {!list ? <Spinner /> : tampil.length === 0 ? <Empty title="Belum ada pelanggan" /> : (
        <Tabel>
          <thead><tr><th>Nama</th><th>No WA</th><th className="r">Kunjungan</th><th className="r">Saldo poin</th><th className="r">Terakhir datang</th></tr></thead>
          <tbody>
            {tampil.map((c) => (
              <tr key={c.wa} onClick={() => setPilih(c)} className="cursor-pointer hover:bg-raised/40">
                <td className="font-medium">{c.nama}</td>
                <td className="tnum text-ink-2">{tampilWa(c.wa)}</td>
                <td className="r">{c.kunjungan}</td>
                <td className="r">{angka(c.poin)}</td>
                <td className="r text-ink-2">{tanggal(c.terakhirDatang)}</td>
              </tr>
            ))}
          </tbody>
        </Tabel>
      )}
      {pilih && <DetailMutasi c={pilih} onClose={() => setPilih(null)} />}
    </div>
  );
}

function DetailMutasi({ c, onClose }: { c: Customer; onClose: () => void }) {
  const [m, setM] = useState<MutasiPoin[] | null>(null);
  useEffect(() => {
    getDocs(query(collection(db, "customers", c.wa, "mutasi"), orderBy("createdAt", "desc"), limit(200))).then((s) =>
      setM(s.docs.map((d) => ({ ...(d.data() as Omit<MutasiPoin, "id">), id: d.id }))),
    );
  }, [c.wa]);
  return (
    <Sheet open onClose={onClose} title={`${c.nama} · ${angka(c.poin)} poin`} wide>
      {!m ? <Spinner /> : m.length === 0 ? <Empty title="Belum ada mutasi" /> : (
        <Tabel>
          <thead><tr><th>Tanggal</th><th>No nota</th><th>Keterangan</th><th>Bukti</th><th className="r">Poin</th><th className="r">Saldo</th></tr></thead>
          <tbody>
            {m.map((x) => (
              <tr key={x.id}>
                <td className="tnum whitespace-nowrap text-ink-2">{tanggal(x.createdAt)} {jam(x.createdAt)}</td>
                <td className="tnum whitespace-nowrap">{x.nota}</td>
                <td className="max-w-[200px] truncate">{x.keterangan}</td>
                <td className="tnum">{x.buktiRedeem || "-"}</td>
                <td className={`r ${x.poin > 0 ? "text-pos" : "text-neg"}`}>{x.poin > 0 ? "+" : "−"}{angka(Math.abs(x.poin))}</td>
                <td className="r">{angka(x.saldo)}</td>
              </tr>
            ))}
          </tbody>
        </Tabel>
      )}
    </Sheet>
  );
}
