"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, query, Timestamp, where } from "firebase/firestore";
import { db } from "./firebase";
import { akhirHari, awalHari, isoHari } from "./format";
import type { MutasiPoin, Order } from "./types";

export interface Rentang { dari: string; sampai: string }

export const rentangHariIni = (): Rentang => ({ dari: isoHari(), sampai: isoHari() });
export const rentangBulanIni = (): Rentang => {
  const d = new Date();
  return { dari: isoHari(new Date(d.getFullYear(), d.getMonth(), 1)), sampai: isoHari() };
};

function rangeQuery(col: string, field: string, r: Rentang) {
  return query(
    collection(db, col),
    where(field, ">=", Timestamp.fromDate(awalHari(r.dari))),
    where(field, "<=", Timestamp.fromDate(akhirHari(r.sampai))),
  );
}

/** Order lunas dalam rentang tanggal bayar (paidAt hanya terisi saat lunas) */
export function useOrderLunas(r: Rentang) {
  const [data, setData] = useState<Order[] | null>(null);
  useEffect(() => {
    setData(null);
    getDocs(rangeQuery("orders", "paidAt", r)).then((s) =>
      setData(
        s.docs
          .map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }))
          .filter((o) => o.status === "lunas")
          .sort((a, b) => a.paidAt!.toMillis() - b.paidAt!.toMillis()),
      ),
    );
  }, [r.dari, r.sampai]); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}

export function useMutasi(r: Rentang) {
  const [data, setData] = useState<MutasiPoin[] | null>(null);
  useEffect(() => {
    setData(null);
    getDocs(rangeQuery("mutasi_poin", "createdAt", r)).then((s) =>
      setData(
        s.docs
          .map((d) => ({ ...(d.data() as Omit<MutasiPoin, "id">), id: d.id }))
          .sort((a, b) => a.createdAt.toMillis() - b.createdAt.toMillis()),
      ),
    );
  }, [r.dari, r.sampai]); // eslint-disable-line react-hooks/exhaustive-deps
  return data;
}

export const kunciHari = (o: Order) => isoHari(o.paidAt!.toDate());

export interface RekapKomisi {
  kode: string;
  nama: string;
  penjualan: number;
  komisi: number;
  transaksi: number;
  perJasa: Map<string, { nama: string; qty: number; nilai: number; komisi: number }>;
  perHari: Map<string, { penjualan: number; komisi: number; qty: number }>;
}

export function rekapKomisi(orders: Order[]): RekapKomisi[] {
  const m = new Map<string, RekapKomisi>();
  for (const o of orders) {
    const r =
      m.get(o.salesKode) ??
      { kode: o.salesKode, nama: o.salesNama, penjualan: 0, komisi: 0, transaksi: 0, perJasa: new Map(), perHari: new Map() };
    r.transaksi++;
    const hari = kunciHari(o);
    const h = r.perHari.get(hari) ?? { penjualan: 0, komisi: 0, qty: 0 };
    for (const i of o.items) {
      const nilai = i.harga * i.qty;
      const kom = i.komisi * i.qty;
      r.penjualan += nilai;
      r.komisi += kom;
      const j = r.perJasa.get(i.id) ?? { nama: i.nama, qty: 0, nilai: 0, komisi: 0 };
      j.qty += i.qty; j.nilai += nilai; j.komisi += kom;
      r.perJasa.set(i.id, j);
      h.penjualan += nilai; h.komisi += kom; h.qty += i.qty;
    }
    r.perHari.set(hari, h);
    m.set(o.salesKode, r);
  }
  return [...m.values()].sort((a, b) => b.penjualan - a.penjualan);
}
