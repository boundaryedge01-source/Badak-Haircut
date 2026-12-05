"use client";
import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { ArrowLeft, Search } from "lucide-react";
import { db } from "@/lib/firebase";
import { angka, normalisasiWa, tampilWa, tanggal } from "@/lib/format";
import type { Customer } from "@/lib/types";
import { GaleriCustomer } from "./GaleriCustomer";
import { Card, Empty, Input, Segmented, Spinner } from "./ui";

export function CariGaleri() {
  const [semua, setSemua] = useState<Customer[] | null>(null);
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState<Customer | null>(null);
  const [bulan, setBulan] = useState<"6" | "12">("6");

  useEffect(() => {
    getDocs(query(collection(db, "customers"), orderBy("terakhirDatang", "desc"), limit(500))).then((s) =>
      setSemua(s.docs.map((d) => d.data() as Customer)),
    );
  }, []);

  const hasil = useMemo(() => {
    if (!semua) return [];
    const t = q.trim().toLowerCase();
    if (!t) return semua.slice(0, 30);
    const digit = t.replace(/\D/g, "");
    const waQ = digit ? normalisasiWa(digit) : "";
    return semua.filter((c) => c.nama.toLowerCase().includes(t) || (digit.length >= 3 && (c.wa.includes(digit) || c.wa.includes(waQ))));
  }, [semua, q]);

  if (pilih)
    return (
      <div className="mx-auto max-w-3xl">
        <button onClick={() => setPilih(null)} className="mb-4 flex items-center gap-2 text-sm text-ink-2 hover:text-ink">
          <ArrowLeft size={16} strokeWidth={1.5} /> Semua pelanggan
        </button>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-lg font-medium">{pilih.nama}</p>
            <p className="tnum text-sm text-ink-3">{tampilWa(pilih.wa)} · {pilih.kunjungan}× datang · {angka(pilih.poin)} poin</p>
          </div>
          <Segmented value={bulan} onChange={setBulan} options={[{ value: "6", label: "6 bulan" }, { value: "12", label: "12 bulan" }]} />
        </div>
        <GaleriCustomer wa={pilih.wa} bulan={Number(bulan)} />
      </div>
    );

  return (
    <div className="mx-auto max-w-3xl">
      <div className="relative">
        <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau nomor WhatsApp" className="pl-9" />
      </div>
      {!semua ? (
        <Spinner />
      ) : hasil.length === 0 ? (
        <Empty title="Pelanggan tidak ditemukan" />
      ) : (
        <Card className="mt-4 divide-y divide-line">
          {hasil.map((c) => (
            <button key={c.wa} onClick={() => setPilih(c)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised/50">
              <div className="grid size-10 shrink-0 place-items-center rounded-full bg-tan text-sm font-medium text-espresso-3">
                {c.nama.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{c.nama}</p>
                <p className="tnum text-[13px] text-ink-3">{tampilWa(c.wa)}</p>
              </div>
              <p className="shrink-0 text-[13px] text-ink-3">{tanggal(c.terakhirDatang)}</p>
            </button>
          ))}
        </Card>
      )}
    </div>
  );
}
