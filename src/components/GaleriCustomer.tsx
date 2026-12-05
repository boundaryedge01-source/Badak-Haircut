"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { ImageOff } from "lucide-react";
import { db } from "@/lib/firebase";
import { tanggal } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Empty, Spinner } from "./ui";

/** Riwayat gaya rambut per kunjungan, default 6 bulan ke belakang */
export function GaleriCustomer({ wa, bulan = 6 }: { wa: string; bulan?: number }) {
  const [list, setList] = useState<Order[] | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);

  useEffect(() => {
    setList(null);
    const batas = new Date();
    batas.setMonth(batas.getMonth() - bulan);
    getDocs(query(collection(db, "orders"), where("wa", "==", wa))).then((s) => {
      const o = s.docs
        .map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }))
        .filter((x) => x.status === "lunas" && x.paidAt && x.paidAt.toDate() >= batas)
        .sort((a, b) => b.paidAt!.toMillis() - a.paidAt!.toMillis());
      setList(o);
    });
  }, [wa, bulan]);

  if (!list) return <Spinner />;
  if (!list.length)
    return <Empty icon={<ImageOff size={24} strokeWidth={1.5} />} title="Belum ada foto" text={`Tidak ada kunjungan dalam ${bulan} bulan terakhir.`} />;

  return (
    <div className="space-y-5">
      {list.map((o) => (
        <section key={o.id}>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <p className="text-sm font-medium">{tanggal(o.paidAt, { weekday: "short", day: "numeric", month: "long", year: "numeric" })}</p>
            <p className="tnum text-[12px] text-ink-3">{o.nota}</p>
          </div>
          <p className="mb-2 truncate text-[13px] text-ink-2">{o.items.map((i) => i.nama).join(", ")} · {o.salesNama}</p>
          <div className="grid grid-cols-3 gap-2">
            {(o.fotoUrls ?? []).map((u, i) => (
              <button key={i} onClick={() => setZoom(u)} className="aspect-[3/4] overflow-hidden rounded-xl bg-raised">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={u} alt={`Foto ${i + 1}`} loading="lazy" className="size-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      ))}
      {zoom && (
        <button onClick={() => setZoom(null)} className="fixed inset-0 z-[60] grid place-items-center bg-espresso/90 p-4" aria-label="Tutup foto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" className="max-h-full max-w-full rounded-xl" />
        </button>
      )}
    </div>
  );
}
