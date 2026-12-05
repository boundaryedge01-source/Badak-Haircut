"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { collection, doc, getDoc, getDocs, limit, orderBy, query } from "firebase/firestore";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, Search } from "lucide-react";
import { db } from "@/lib/firebase";
import { ambilPromoAktif, ambilSettings } from "@/lib/data";
import { angka, normalisasiWa, tampilWa, tanggal, waValid } from "@/lib/format";
import type { Customer, MutasiPoin, Promo, Settings } from "@/lib/types";
import { Button, Card, cx, Empty, Input, Spinner } from "@/components/ui";
import { KartuMember } from "@/components/KartuMember";

const KUNCI_WA = "badak_wa";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <CekPoin />
    </Suspense>
  );
}

function CekPoin() {
  const params = useSearchParams();
  const [waInput, setWaInput] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [hasil, setHasil] = useState<{ customer: Customer | null; mutasi: MutasiPoin[]; wa: string } | null>(null);
  const [promo, setPromo] = useState<Promo[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  const cari = async (raw: string) => {
    const wa = normalisasiWa(raw);
    if (!waValid(wa)) { setErr("Nomor WhatsApp belum benar"); return; }
    setErr(""); setLoading(true);
    try {
      const [c, m] = await Promise.all([
        getDoc(doc(db, "customers", wa)),
        getDocs(query(collection(db, "customers", wa, "mutasi"), orderBy("createdAt", "desc"), limit(60))),
      ]);
      setHasil({
        wa,
        customer: c.exists() ? (c.data() as Customer) : null,
        mutasi: m.docs.map((d) => ({ ...(d.data() as Omit<MutasiPoin, "id">), id: d.id })),
      });
      try { localStorage.setItem(KUNCI_WA, wa); } catch {}
    } catch {
      setErr("Gagal memuat data, periksa koneksi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    ambilPromoAktif().then(setPromo).catch(() => {});
    ambilSettings().then(setSettings).catch(() => {});
    let awal = params.get("wa") || "";
    try { awal ||= localStorage.getItem(KUNCI_WA) || ""; } catch {}
    if (awal) { setWaInput(tampilWa(awal)); cari(awal); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="min-h-dvh bg-bg pb-12">
      <header className="bg-espresso px-5 pb-10 pt-[max(20px,env(safe-area-inset-top))] text-cream md:px-10 md:pb-14 md:pt-8">
       <div className="mx-auto max-w-md md:max-w-5xl">
        <Link href="/" aria-label="Beranda" className="grid size-10 place-items-center rounded-full bg-white/8 hover:bg-white/12">
          <ArrowLeft size={18} strokeWidth={1.5} />
        </Link>
        <h1 className="mt-6 font-display text-[30px] leading-tight md:text-[44px]">Poin & promo</h1>
        <form
          className="mt-5 flex max-w-md gap-2"
          onSubmit={(e) => { e.preventDefault(); cari(waInput); }}
        >
          <div className="relative flex-1">
            <Search size={16} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-3" />
            <Input
              value={waInput}
              onChange={(e) => setWaInput(e.target.value)}
              placeholder="Nomor WhatsApp"
              inputMode="tel"
              className="border-transparent pl-9"
            />
          </div>
          <Button type="submit" variant="brass" loading={loading}>Cek</Button>
        </form>
        {err && <p className="mt-2 text-[13px] text-[#f0b4ae]">{err}</p>}
       </div>
      </header>

      <div className="-mt-4 rounded-t-3xl bg-bg px-5 pt-6 md:px-10 md:pt-10">
       <div className="mx-auto max-w-md md:grid md:max-w-5xl md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:items-start md:gap-8 xl:gap-12">
        <div className="md:sticky md:top-6">
        {hasil && (
          <section className="enter">
            {hasil.customer ? (
              <KartuMember nama={hasil.customer.nama} poin={hasil.customer.poin} kunjungan={hasil.customer.kunjungan} />
            ) : (
              <Card className="p-5">
                <p className="font-medium">Nomor ini belum terdaftar</p>
                <p className="mt-1 text-sm text-ink-2">
                  Poin otomatis terkumpul setelah transaksi pertama dengan nomor {tampilWa(hasil.wa)}.
                </p>
              </Card>
            )}

            {settings && settings.hadiah.length > 0 && hasil.customer && (
              <div className="mt-3 rounded-2xl border border-line bg-card p-4">
                <p className="text-sm font-medium">Bisa ditukar</p>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {[...settings.hadiah].sort((a, b) => a.poin - b.poin).map((h) => {
                    const bisa = hasil.customer!.poin >= h.poin;
                    return (
                      <li key={h.id} className="flex justify-between gap-4">
                        <span className={bisa ? "text-ink" : "text-ink-3"}>{h.nama}</span>
                        <span className={cx("tnum", bisa ? "text-brass-ink" : "text-ink-3")}>{angka(h.poin)} poin</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 text-[13px] text-ink-3">Tukar saat transaksi berikutnya, langsung dari QR meja.</p>
              </div>
            )}
          </section>
        )}

        {promo.length > 0 && (
          <section className="mt-8 md:hidden">
            <h2 className="mb-3 text-sm font-medium text-ink-2">Promo berlangsung</h2>
            <div className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1">
              {promo.map((p) => (
                <article key={p.id} className="relative w-[82%] shrink-0 snap-start overflow-hidden rounded-2xl bg-espresso-2 text-cream">
                  {p.gambarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.gambarUrl} alt="" className="aspect-[16/9] w-full object-cover" />
                  ) : (
                    <div className="aspect-[16/9] w-full bg-[radial-gradient(120%_90%_at_100%_0%,#4a3726,#231912)]" />
                  )}
                  <div className="p-4">
                    <p className="font-medium">{p.judul}</p>
                    {p.deskripsi && <p className="mt-1 line-clamp-2 text-[13px] text-cream/70">{p.deskripsi}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        </div>
        <div>
        {promo.length > 0 && (
          <section className="mt-8 hidden md:mt-0 md:block">
            <h2 className="mb-3 text-sm font-medium text-ink-2">Promo berlangsung</h2>
            <div className="grid gap-3 xl:grid-cols-2">
              {promo.map((p) => (
                <article key={p.id} className="overflow-hidden rounded-2xl bg-espresso-2 text-cream">
                  {p.gambarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.gambarUrl} alt="" className="aspect-[16/9] w-full object-cover" />
                  ) : (
                    <div className="aspect-[16/9] w-full bg-[radial-gradient(120%_90%_at_100%_0%,#4a3726,#231912)]" />
                  )}
                  <div className="p-4">
                    <p className="font-medium">{p.judul}</p>
                    {p.deskripsi && <p className="mt-1 line-clamp-2 text-[13px] text-cream/70">{p.deskripsi}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
        {!hasil && promo.length === 0 && (
          <p className="hidden text-sm text-ink-3 md:block">Masukkan nomor WhatsApp untuk melihat saldo dan riwayat poin.</p>
        )}
        {hasil?.customer && (
          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium text-ink-2">Mutasi poin</h2>
            {hasil.mutasi.length === 0 ? (
              <Empty title="Belum ada mutasi" />
            ) : (
              <Card className="divide-y divide-line">
                {hasil.mutasi.map((m) => (
                  <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                    <div
                      className={cx(
                        "grid size-9 shrink-0 place-items-center rounded-full",
                        m.tipe === "tambah" ? "bg-[#e3efe6] text-pos" : "bg-[#f6e4e2] text-neg",
                      )}
                    >
                      {m.tipe === "tambah" ? <ArrowDownRight size={16} strokeWidth={1.5} /> : <ArrowUpRight size={16} strokeWidth={1.5} />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{m.keterangan}</p>
                      <p className="tnum text-[12px] text-ink-3">
                        {tanggal(m.createdAt)} · {m.nota}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={cx("tnum text-sm font-medium", m.poin > 0 ? "text-pos" : "text-neg")}>
                        {m.poin > 0 ? "+" : "−"}{angka(Math.abs(m.poin))}
                      </p>
                      <p className="tnum text-[12px] text-ink-3">saldo {angka(m.saldo)}</p>
                    </div>
                  </div>
                ))}
              </Card>
            )}
          </section>
        )}
        </div>
       </div>
      </div>
    </main>
  );
}
