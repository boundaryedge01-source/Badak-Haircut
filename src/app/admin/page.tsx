"use client";
import { useMemo } from "react";
import { AdminPage, Stat } from "@/components/admin";
import { Card, Spinner } from "@/components/ui";
import { angka, isoHari, rupiah } from "@/lib/format";
import { kunciHari, rekapKomisi, rentangBulanIni, useOrderLunas } from "@/lib/report";

export default function Ringkasan() {
  return (
    <AdminPage title={new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" })}>
      <Isi />
    </AdminPage>
  );
}

function Isi() {
  const rentang = useMemo(rentangBulanIni, []);
  const orders = useOrderLunas(rentang);

  const data = useMemo(() => {
    if (!orders) return null;
    const hariIni = isoHari();
    const today = orders.filter((o) => kunciHari(o) === hariIni);
    const omzet = orders.reduce((t, o) => t + o.total, 0);
    const komisi = rekapKomisi(orders).reduce((t, r) => t + r.komisi, 0);
    const pelanggan = new Set(orders.map((o) => o.wa).filter(Boolean)).size; // tamu (tanpa WA) tidak dihitung

    const now = new Date();
    const jmlHari = now.getDate();
    const perHari = Array.from({ length: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() }, (_, i) => {
      const k = isoHari(new Date(now.getFullYear(), now.getMonth(), i + 1));
      return { hari: i + 1, total: orders.filter((o) => kunciHari(o) === k).reduce((t, o) => t + o.total, 0), lewat: i + 1 <= jmlHari };
    });

    const jasa = new Map<string, { nama: string; qty: number }>();
    orders.forEach((o) => o.items.forEach((i) => {
      const j = jasa.get(i.id) ?? { nama: i.nama, qty: 0 };
      j.qty += i.qty;
      jasa.set(i.id, j);
    }));
    const terlaris = [...jasa.values()].sort((a, b) => b.qty - a.qty).slice(0, 6);

    return {
      todayOmzet: today.reduce((t, o) => t + o.total, 0),
      todayCount: today.length,
      omzet, komisi, pelanggan, count: orders.length, perHari, terlaris,
    };
  }, [orders]);

  if (!data) return <Spinner />;
  const maks = Math.max(1, ...data.perHari.map((d) => d.total));
  const maksJasa = Math.max(1, ...data.terlaris.map((t) => t.qty));
  const hariIni = new Date().getDate();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Omzet hari ini" value={rupiah(data.todayOmzet)} sub={`${data.todayCount} transaksi`} />
        <Stat label="Omzet bulan ini" value={rupiah(data.omzet)} sub={`${data.count} transaksi`} />
        <Stat label="Komisi sales bulan ini" value={rupiah(data.komisi)} />
        <Stat label="Pelanggan bulan ini" value={angka(data.pelanggan)} sub="nomor WA berbeda" />
      </div>

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        <Card className="p-5">
          <div className="flex items-baseline justify-between">
            <p className="font-medium">Omzet harian</p>
            <p className="text-[13px] text-ink-3">Hari ini disorot</p>
          </div>
          <div className="mt-6 flex h-64 items-end gap-[3px]">
            {data.perHari.map((d) => (
              <div key={d.hari} className="group relative flex h-full flex-1 flex-col justify-end">
                <div
                  className={
                    d.hari === hariIni ? "rounded-t-[3px] bg-brass" : d.lewat ? "rounded-t-[3px] bg-espresso-3/70" : "rounded-t-[3px] bg-raised"
                  }
                  style={{ height: `${Math.max(d.total ? 3 : 1, (d.total / maks) * 100)}%` }}
                />
                <span className="tnum pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-espresso px-2 py-1 text-[12px] text-cream group-hover:block">
                  {d.hari} · {rupiah(d.total)}
                </span>
              </div>
            ))}
          </div>
          <div className="tnum mt-2 flex justify-between text-[12px] text-ink-3">
            <span>1</span><span>{Math.ceil(data.perHari.length / 2)}</span><span>{data.perHari.length}</span>
          </div>
        </Card>

        <Card className="p-5">
          <p className="font-medium">Layanan terlaris</p>
          {data.terlaris.length === 0 ? (
            <p className="mt-4 text-sm text-ink-3">Belum ada transaksi bulan ini</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {data.terlaris.map((t) => (
                <li key={t.nama}>
                  <div className="flex justify-between text-sm">
                    <span className="truncate">{t.nama}</span>
                    <span className="tnum text-ink-3">{t.qty}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-raised">
                    <div className="h-full rounded-full bg-espresso-3" style={{ width: `${(t.qty / maksJasa) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
