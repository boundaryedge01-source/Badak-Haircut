"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, query, Timestamp, where } from "firebase/firestore";
import { Receipt } from "lucide-react";
import { db } from "@/lib/firebase";
import { akhirHari, awalHari, isoHari, jam, rupiah, tampilWa } from "@/lib/format";
import { kasirNav } from "@/lib/nav";
import { useStaff } from "@/lib/useStaff";
import type { Order } from "@/lib/types";
import { StaffShell } from "@/components/StaffShell";
import { Badge, Card, Empty, Input, Spinner } from "@/components/ui";

export default function KasirRiwayat() {
  const { staff, loading, keluar } = useStaff("kasir");
  const [hari, setHari] = useState(isoHari());
  const [list, setList] = useState<Order[] | null>(null);

  useEffect(() => {
    if (loading) return;
    setList(null);
    getDocs(
      query(
        collection(db, "orders"),
        where("paidAt", ">=", Timestamp.fromDate(awalHari(hari))),
        where("paidAt", "<=", Timestamp.fromDate(akhirHari(hari))),
      ),
    ).then((s) =>
      setList(
        s.docs
          .map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }))
          .sort((a, b) => b.paidAt!.toMillis() - a.paidAt!.toMillis()),
      ),
    );
  }, [hari, loading]);

  const total = (list ?? []).reduce((t, o) => t + o.total, 0);

  return (
    <StaffShell nav={kasirNav} staff={staff} onLogout={keluar} title="Riwayat transaksi">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Input type="date" value={hari} max={isoHari()} onChange={(e) => setHari(e.target.value)} className="w-44" />
          <p className="tnum text-sm text-ink-2">
            {list?.length ?? 0} transaksi · <span className="font-medium text-ink">{rupiah(total)}</span>
          </p>
        </div>
        {!list ? (
          <Spinner />
        ) : list.length === 0 ? (
          <Empty icon={<Receipt size={24} strokeWidth={1.5} />} title="Belum ada transaksi lunas" />
        ) : (
          <Card className="mt-4 divide-y divide-line">
            {list.map((o) => (
              <div key={o.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex -space-x-2">
                  {(o.fotoUrls ?? []).slice(0, 2).map((u, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={u} alt="" className="size-10 rounded-full border-2 border-card object-cover" />
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{o.nama}</p>
                  <p className="tnum truncate text-[13px] text-ink-3">{o.nota} · {tampilWa(o.wa)} · Meja {o.meja}</p>
                </div>
                <div className="text-right">
                  <p className="tnum font-medium">{rupiah(o.total)}</p>
                  <p className="tnum text-[12px] text-ink-3">
                    {jam(o.paidAt)} {o.redeem && <Badge tone="brass">Redeem</Badge>}
                  </p>
                </div>
              </div>
            ))}
          </Card>
        )}
      </div>
    </StaffShell>
  );
}
