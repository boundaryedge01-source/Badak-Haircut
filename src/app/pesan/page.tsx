"use client";
import { beritahuNotif, siapkanNotif } from "@/lib/notif";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  addDoc, collection, doc, getDoc, onSnapshot, serverTimestamp, Timestamp,
} from "firebase/firestore";
import {
  ArrowLeft, Check, CheckCircle2, Clock, Download, FastForward, Gift, Minus, Plus, Scissors, TicketPercent, XCircle,
} from "lucide-react";
import { db } from "@/lib/firebase";
import {
  ambilLayanan, ambilSales, ambilSettings, cekVoucher, hitungDiskon, hitungSubtotal, poinDari,
} from "@/lib/data";
import { angka, namaPanggilan, normalisasiWa, rupiah, sapaanWaktu, tampilWa, waValid } from "@/lib/format";
import type { Customer, Hadiah, Layanan, Order, OrderItem, Sales, Settings, Voucher } from "@/lib/types";
import { Button, Card, cx, Field, Input, Logo, Spinner } from "@/components/ui";
import { KartuMember } from "@/components/KartuMember";

type Step = "layanan" | "data" | "poin" | "voucher" | "bayar";
const KUNCI_ORDER = "badak_order_aktif";

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Pesan />
    </Suspense>
  );
}

function Pesan() {
  const params = useSearchParams();
  const kodeSales = (params.get("s") || params.get("meja") || "").toUpperCase();

  const [settings, setSettings] = useState<Settings | null>(null);
  const [layanan, setLayanan] = useState<Layanan[]>([]);
  const [sales, setSales] = useState<Sales | null | undefined>(undefined);
  const [step, setStep] = useState<Step>("layanan");

  const [keranjang, setKeranjang] = useState<Record<string, number>>({});
  const [nama, setNama] = useState("");
  const [waInput, setWaInput] = useState("");
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [hadiahPilih, setHadiahPilih] = useState<Hadiah | null>(null);
  const [setuju, setSetuju] = useState(false);
  const [voucher, setVoucher] = useState<Voucher | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    Promise.all([ambilSettings(), ambilLayanan(), ambilSales(kodeSales)]).then(([s, l, sl]) => {
      setSettings(s);
      setLayanan(l);
      setSales(sl);
    });
    try {
      const simpan = sessionStorage.getItem(KUNCI_ORDER);
      if (simpan) setOrderId(simpan);
    } catch {}
  }, [kodeSales]);

  // Pantau order: kasir menekan Sukses → layar customer berubah sendiri
  useEffect(() => {
    if (!orderId) return;
    return onSnapshot(doc(db, "orders", orderId), (s) => {
      if (!s.exists()) {
        setOrderId(null);
        return;
      }
      const o = { ...(s.data() as Omit<Order, "id">), id: s.id };
      setOrder((lama) => {
        if (lama?.status === "menunggu" && o.status === "lunas") beritahu(o);
        return o;
      });
      setStep("bayar");
    });
  }, [orderId]);

  const items: OrderItem[] = useMemo(
    () =>
      layanan
        .filter((l) => keranjang[l.id])
        .map((l) => ({ id: l.id, nama: l.nama, harga: l.harga, komisi: l.komisi, qty: keranjang[l.id] })),
    [layanan, keranjang],
  );
  const subtotal = hitungSubtotal(items);
  const diskon = voucher ? hitungDiskon(voucher, subtotal) : 0;

  const pesanBaru = () => {
    try { sessionStorage.removeItem(KUNCI_ORDER); } catch {}
    setOrderId(null); setOrder(null); setKeranjang({}); setVoucher(null);
    setHadiahPilih(null); setSetuju(false); setStep("layanan");
  };

  /** Buat pesanan. Mode tamu: tanpa nama/WA, tanpa poin, tanpa voucher. */
  const buatOrder = async (modeTamu: boolean) => {
    if (!settings || !sales) return;
    const dsk = modeTamu ? 0 : diskon;
    const kodeUnik =
      settings.kodeUnik && subtotal - dsk > 1000 ? 1 + Math.floor(Math.random() * 99) : 0;
    const data = {
      status: "menunggu",
      tamu: modeTamu,
      wa: modeTamu ? "" : normalisasiWa(waInput),
      nama: modeTamu ? "Tamu" : nama.trim(),
      salesKode: sales.kode,
      salesNama: sales.nama,
      meja: sales.meja,
      items,
      subtotal,
      voucherKode: modeTamu ? null : voucher?.kode ?? null,
      diskon: dsk,
      kodeUnik,
      total: subtotal - dsk - kodeUnik,
      redeem:
        !modeTamu && hadiahPilih && setuju
          ? { hadiahId: hadiahPilih.id, nama: hadiahPilih.nama, poin: hadiahPilih.poin, disetujuiAt: Timestamp.now() }
          : null,
      createdAt: serverTimestamp(),
    };
    const ref = await addDoc(collection(db, "orders"), data);
    try { sessionStorage.setItem(KUNCI_ORDER, ref.id); } catch {}
    siapkanNotif();
    fetch("/api/push/", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: ref.id }), keepalive: true }).catch(() => {});
    setOrderId(ref.id);
  };

  if (!settings || sales === undefined) return <Spinner />;

  if (order) return <LayarBayar order={order} settings={settings} onBaru={pesanBaru} />;

  if (!sales || !sales.aktif)
    return (
      <Shell>
        <div className="px-5 pt-16 text-center">
          <p className="font-display text-2xl">QR meja tidak dikenali</p>
          <p className="mx-auto mt-2 max-w-xs text-sm text-ink-2">
            Scan ulang QR yang ada di meja kamu, atau minta bantuan kasir.
          </p>
          <Link href="/poin/" className="mt-6 inline-block text-sm font-medium text-brass-ink underline underline-offset-4">
            Cek saldo poin
          </Link>
        </div>
      </Shell>
    );

  const kembali = () =>
    setStep(({ data: "layanan", poin: "data", voucher: "poin" } as Record<Step, Step>)[step] ?? "layanan");

  // Sapaan ramah: pakai nama panggilan setelah customer mengisi data
  const panggilan = namaPanggilan(nama);
  const sapa =
    step === "layanan"
      ? `${sapaanWaktu()}! Selamat datang di ${settings.namaToko || "Badak Haircut"}`
      : step === "data"
        ? `${sapaanWaktu()}! Kenalan dulu, yuk`
        : panggilan
          ? `${sapaanWaktu()}, Kak ${panggilan}`
          : sapaanWaktu();

  return (
    <Shell>
      <Header
        meja={sales.meja}
        salesNama={sales.nama}
        onBack={step !== "layanan" ? kembali : undefined}
        sapa={sapa}
        judul={
          { layanan: "Pilih layanan", data: "Data kamu", poin: "Poin kamu", voucher: "Kode voucher", bayar: "" }[step]
        }
        langkah={["layanan", "data", "poin", "voucher"].indexOf(step) + 1}
      />

      {step === "layanan" && (
        <PilihLayanan
          layanan={layanan}
          keranjang={keranjang}
          setKeranjang={setKeranjang}
          subtotal={subtotal}
          onNext={() => setStep("data")}
        />
      )}

      {step === "data" && (
        <IsiData
          nama={nama}
          setNama={setNama}
          wa={waInput}
          setWa={setWaInput}
          onSkip={() => buatOrder(true)}
          onNext={async (wa) => {
            const s = await getDoc(doc(db, "customers", wa));
            const c = s.exists() ? (s.data() as Customer) : null;
            setCustomer(c);
            if (c && !nama.trim()) setNama(c.nama);
            setHadiahPilih(null);
            setSetuju(false);
            setStep("poin");
          }}
        />
      )}

      {step === "poin" && (
        <SambutPoin
          nama={nama}
          customer={customer}
          settings={settings}
          estimasiPoin={poinDari(subtotal, settings.rupiahPerPoin)}
          hadiahPilih={hadiahPilih}
          setHadiahPilih={(h) => { setHadiahPilih(h); setSetuju(false); }}
          setuju={setuju}
          setSetuju={setSetuju}
          onNext={() => setStep("voucher")}
        />
      )}

      {step === "voucher" && (
        <IsiVoucher
          subtotal={subtotal}
          wa={normalisasiWa(waInput)}
          nama={panggilan}
          voucher={voucher}
          setVoucher={setVoucher}
          onNext={() => buatOrder(false)}
        />
      )}
    </Shell>
  );
}

function beritahu(o: Order) {
  if (o.tamu) {
    beritahuNotif("sukses", "Pembayaran diterima", `Nota ${o.nota}. Terima kasih, silakan duduk`);
    return;
  }
  beritahuNotif("sukses", "Pembayaran diterima", `Terima kasih, Kak ${namaPanggilan(o.nama)}! Nota ${o.nota} · +${o.poinDidapat ?? 0} poin. Saldo poin kamu ${o.saldoPoin ?? 0}`);
}

/* ---------- Kerangka ---------- */

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-md bg-bg pb-32 md:grid md:max-w-none md:grid-cols-[340px_1fr] md:pb-0 xl:grid-cols-[440px_1fr]">
      {children}
    </main>
  );
}

function Header({
  meja, salesNama, judul, onBack, langkah, sapa,
}: { meja: string; salesNama: string; judul: string; onBack?: () => void; langkah: number; sapa?: string }) {
  return (
    <header className="bg-espresso px-5 pb-8 pt-[max(20px,env(safe-area-inset-top))] text-cream md:sticky md:top-0 md:flex md:h-dvh md:flex-col md:px-8 md:pb-10 md:pt-10 xl:px-12">
      <div className="flex h-10 items-center justify-between">
        {onBack ? (
          <button onClick={onBack} aria-label="Kembali" className="grid size-10 place-items-center rounded-full bg-white/8 hover:bg-white/12">
            <ArrowLeft size={18} strokeWidth={1.5} />
          </button>
        ) : (
          <Logo size={40} />
        )}
        <div className="text-right text-[13px] leading-tight">
          <p className="text-cream/60">Meja {meja}</p>
          <p className="text-cream/90">{salesNama}</p>
        </div>
      </div>
      <div className="mt-auto hidden pt-10 md:block">
        <Logo size={120} />
      </div>
      {sapa && <p className="mt-6 text-[15px] text-brass md:text-base">{sapa}</p>}
      <h1 className={cx("font-display text-[30px] leading-tight md:text-[40px] xl:text-[48px]", sapa ? "mt-1" : "mt-6")}>{judul}</h1>
      <div className="mt-4 flex gap-1.5 md:mt-6" aria-label={`Langkah ${langkah} dari 4`}>
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={cx("h-1 flex-1 rounded-full", i <= langkah ? "bg-brass" : "bg-white/12")} />
        ))}
      </div>
    </header>
  );
}

function BarBawah({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 md:sticky md:bottom-0 md:mt-8">
      <div className="mx-auto max-w-md border-t border-line bg-bg/95 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:max-w-2xl md:px-0 md:pb-6">
        {children}
      </div>
    </div>
  );
}

/* ---------- 1. Layanan ---------- */

function PilihLayanan({
  layanan, keranjang, setKeranjang, subtotal, onNext,
}: {
  layanan: Layanan[];
  keranjang: Record<string, number>;
  setKeranjang: React.Dispatch<React.SetStateAction<Record<string, number>>>;
  subtotal: number;
  onNext: () => void;
}) {
  const grup = useMemo(() => {
    const m = new Map<string, Layanan[]>();
    layanan.forEach((l) => m.set(l.kategori || "Layanan", [...(m.get(l.kategori || "Layanan") ?? []), l]));
    return [...m.entries()];
  }, [layanan]);
  const jumlah = Object.values(keranjang).reduce((a, b) => a + b, 0);
  const ubah = (id: string, d: number) =>
    setKeranjang((k) => {
      const n = Math.max(0, Math.min(9, (k[id] ?? 0) + d));
      const baru = { ...k };
      if (n) baru[id] = n; else delete baru[id];
      return baru;
    });

  return (
    <div className="-mt-4 rounded-t-3xl bg-bg px-5 pt-6 md:mt-0 md:min-h-dvh md:rounded-none md:px-10 md:pt-12 xl:px-16">
      {layanan.length === 0 && (
        <p className="py-12 text-center text-sm text-ink-3">Belum ada layanan. Hubungi kasir.</p>
      )}
      {grup.map(([kat, list]) => (
        <section key={kat} className="mb-6">
          <h2 className="mb-3 text-sm font-medium text-ink-2">{kat}</h2>
          <div className="grid gap-2 lg:grid-cols-2 2xl:grid-cols-3">
            {list.map((l) => {
              const q = keranjang[l.id] ?? 0;
              return (
                <div
                  key={l.id}
                  className={cx(
                    "flex items-center gap-3 rounded-2xl border bg-card p-3 transition-colors duration-150",
                    q ? "border-brass-ink/40" : "border-line",
                  )}
                >
                  <button onClick={() => ubah(l.id, q ? 0 : 1)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-espresso">
                      {l.fotoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.fotoUrl} alt="" className="size-full object-cover" />
                      ) : (
                        <div className="grid size-full place-items-center text-brass">
                          <Scissors size={22} strokeWidth={1.5} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium">{l.nama}</p>
                      {l.deskripsi && <p className="truncate text-[13px] text-ink-3">{l.deskripsi}</p>}
                      <p className="tnum mt-0.5 text-[15px] text-ink">
                        {rupiah(l.harga)}
                        {l.durasi > 0 && <span className="text-[13px] text-ink-3"> · {l.durasi} menit</span>}
                      </p>
                    </div>
                  </button>
                  {q === 0 ? (
                    <button
                      onClick={() => ubah(l.id, 1)}
                      aria-label={`Tambah ${l.nama}`}
                      className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-ink-2 hover:bg-raised"
                    >
                      <Plus size={16} strokeWidth={1.5} />
                    </button>
                  ) : (
                    <div className="flex shrink-0 items-center gap-1 rounded-full bg-espresso p-1 text-cream">
                      <button onClick={() => ubah(l.id, -1)} aria-label="Kurangi" className="grid size-7 place-items-center rounded-full hover:bg-white/10">
                        <Minus size={14} strokeWidth={1.75} />
                      </button>
                      <span className="tnum w-4 text-center text-sm">{q}</span>
                      <button onClick={() => ubah(l.id, 1)} aria-label="Tambah" className="grid size-7 place-items-center rounded-full hover:bg-white/10">
                        <Plus size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <BarBawah>
        <div className="flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-ink-3">{jumlah ? `${jumlah} layanan` : "Belum ada layanan"}</p>
            <p className="tnum text-lg font-medium">{rupiah(subtotal)}</p>
          </div>
          <Button size="lg" disabled={!jumlah} onClick={onNext} className="w-40">
            Lanjut
          </Button>
        </div>
      </BarBawah>
    </div>
  );
}

/* ---------- 2. Data customer ---------- */

function IsiData({
  nama, setNama, wa, setWa, onNext, onSkip,
}: {
  nama: string; setNama: (v: string) => void; wa: string; setWa: (v: string) => void;
  onNext: (wa: string) => Promise<void>;
  onSkip: () => Promise<void>;
}) {
  const [err, setErr] = useState<{ nama?: string; wa?: string }>({});
  const [loading, setLoading] = useState(false);
  const [tanyaSkip, setTanyaSkip] = useState(false);
  const [skipLoading, setSkipLoading] = useState(false);
  const [errSkip, setErrSkip] = useState("");
  const kirim = async () => {
    const n = normalisasiWa(wa);
    const e: typeof err = {};
    if (nama.trim().length < 2) e.nama = "Isi nama kamu";
    if (!waValid(n)) e.wa = "Nomor WhatsApp belum benar, contoh 0812 3456 7890";
    setErr(e);
    if (Object.keys(e).length) return;
    setLoading(true);
    try { await onNext(n); } finally { setLoading(false); }
  };
  return (
    <div className="-mt-4 space-y-4 rounded-t-3xl bg-bg px-5 pt-6 md:mt-0 md:min-h-dvh md:max-w-xl md:rounded-none md:px-10 md:pt-12 xl:px-16">
      <p className="text-sm text-ink-2">
        Nomor WhatsApp jadi kartu member kamu. Poin dari setiap kunjungan tersimpan di nomor ini.
      </p>
      <Field label="Nama" error={err.nama}>
        <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama panggilan" autoComplete="name" />
      </Field>
      <Field label="Nomor WhatsApp" error={err.wa}>
        <Input
          value={wa}
          onChange={(e) => setWa(e.target.value)}
          placeholder="0812 3456 7890"
          inputMode="tel"
          autoComplete="tel"
        />
      </Field>

      {/* Opsi cepat: lewati isi data, konsekuensinya tanpa poin & voucher */}
      {!tanyaSkip ? (
        <button
          type="button"
          onClick={() => setTanyaSkip(true)}
          className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-ink/20 px-4 py-3 text-left text-sm text-ink-2 hover:bg-raised"
        >
          <FastForward size={18} strokeWidth={1.5} className="shrink-0 text-ink-3" />
          <span className="flex-1">
            Lagi buru-buru? <span className="font-medium text-ink">Lewati isi data</span>
          </span>
        </button>
      ) : (
        <div className="rounded-2xl border border-line bg-card p-4">
          <p className="text-sm font-medium">Lanjut tanpa nama & nomor WA?</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
            <li>Transaksi ini <span className="font-medium text-ink">tidak mendapat poin</span></li>
            <li><span className="font-medium text-ink">Tidak bisa memakai voucher</span> atau tukar poin</li>
          </ul>
          {errSkip && <p className="mt-2 text-[13px] text-neg">{errSkip}</p>}
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setTanyaSkip(false)} disabled={skipLoading}>Isi data saja</Button>
            <Button
              loading={skipLoading}
              onClick={async () => {
                setSkipLoading(true); setErrSkip("");
                try { await onSkip(); } catch { setErrSkip("Gagal membuat pesanan. Periksa koneksi lalu coba lagi"); setSkipLoading(false); }
              }}
            >
              Ya, lewati
            </Button>
          </div>
        </div>
      )}

      <BarBawah>
        <Button size="lg" className="w-full" loading={loading} onClick={kirim} disabled={skipLoading}>
          Lanjut
        </Button>
      </BarBawah>
    </div>
  );
}

/* ---------- 3. Sambutan & poin ---------- */

function SambutPoin({
  nama, customer, settings, estimasiPoin, hadiahPilih, setHadiahPilih, setuju, setSetuju, onNext,
}: {
  nama: string;
  customer: Customer | null;
  settings: Settings;
  estimasiPoin: number;
  hadiahPilih: Hadiah | null;
  setHadiahPilih: (h: Hadiah | null) => void;
  setuju: boolean;
  setSetuju: (v: boolean) => void;
  onNext: () => void;
}) {
  const poin = customer?.poin ?? 0;
  const hadiah = [...settings.hadiah].sort((a, b) => a.poin - b.poin);
  return (
    <div className="-mt-4 rounded-t-3xl bg-bg px-5 pt-6 md:mt-0 md:min-h-dvh md:rounded-none md:px-10 md:pt-12 xl:px-16">
      <div className="md:max-w-md">
        <KartuMember nama={nama} poin={poin} baru={!customer} kunjungan={customer?.kunjungan ?? 0} />
      </div>

      <p className="mt-4 max-w-xl text-sm text-ink-2">
        {customer
          ? `Senang ketemu lagi, Kak ${namaPanggilan(nama)}! Ini kunjungan ke-${(customer.kunjungan ?? 0) + 1} kamu. `
          : `Hai Kak ${namaPanggilan(nama)}, selamat bergabung jadi member ${settings.namaToko || "Badak Haircut"}! `}
        Transaksi ini menambah sekitar <span className="tnum font-medium text-ink">{angka(estimasiPoin)} poin</span>
        {settings.rupiahPerPoin > 0 && <> (1 poin tiap {rupiah(settings.rupiahPerPoin)})</>}.
      </p>

      {hadiah.length > 0 && (
        <section className="mt-6 max-w-2xl">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-sm font-medium text-ink-2">Tukar poin dengan merchandise</h2>
            <span className="text-[13px] text-ink-3">Opsional</span>
          </div>
          <div className="space-y-2">
            {hadiah.map((h) => {
              const bisa = poin >= h.poin;
              const aktif = hadiahPilih?.id === h.id;
              return (
                <button
                  key={h.id}
                  disabled={!bisa}
                  onClick={() => setHadiahPilih(aktif ? null : h)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-2xl border bg-card p-3 text-left transition-colors duration-150",
                    aktif ? "border-brass-ink/50 bg-[#fbf6ec]" : "border-line",
                    !bisa && "opacity-55",
                  )}
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised text-ink-2">
                    <Gift size={18} strokeWidth={1.5} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{h.nama}</p>
                    <p className="tnum text-[13px] text-ink-3">
                      {angka(h.poin)} poin{!bisa && ` · kurang ${angka(h.poin - poin)}`}
                    </p>
                  </div>
                  <span
                    className={cx(
                      "grid size-6 place-items-center rounded-full border",
                      aktif ? "border-espresso bg-espresso text-cream" : "border-line",
                    )}
                  >
                    {aktif && <Check size={14} strokeWidth={2} />}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-[13px] text-ink-3">Penukaran poin hanya bisa bersamaan dengan transaksi layanan.</p>

          {hadiahPilih && (
            <label className="mt-4 flex gap-3 rounded-2xl border border-line bg-card p-4">
              <input
                type="checkbox"
                checked={setuju}
                onChange={(e) => setSetuju(e.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-[#231912]"
              />
              <span className="text-sm text-ink-2">
                Saya setuju menukar <span className="tnum font-medium text-ink">{angka(hadiahPilih.poin)} poin</span> dengan{" "}
                <span className="font-medium text-ink">{hadiahPilih.nama}</span>. Poin dipotong setelah pembayaran dikonfirmasi kasir.
              </span>
            </label>
          )}
        </section>
      )}

      <BarBawah>
        <Button size="lg" className="w-full" disabled={!!hadiahPilih && !setuju} onClick={onNext}>
          {hadiahPilih ? "Lanjut dengan penukaran" : "Lanjut"}
        </Button>
      </BarBawah>
    </div>
  );
}

/* ---------- 4. Voucher ---------- */

function IsiVoucher({
  subtotal, wa, nama, voucher, setVoucher, onNext,
}: {
  subtotal: number; wa: string; nama: string; voucher: Voucher | null; setVoucher: (v: Voucher | null) => void; onNext: () => Promise<void>;
}) {
  const [kode, setKode] = useState(voucher?.kode ?? "");
  const [err, setErr] = useState("");
  const [cek, setCek] = useState(false);
  const [kirim, setKirim] = useState(false);

  const pakai = async () => {
    setCek(true); setErr("");
    try {
      const r = await cekVoucher(kode, subtotal, wa);
      if (typeof r === "string") { setErr(r); setVoucher(null); } else setVoucher(r);
    } catch { setErr("Gagal mengecek voucher, coba lagi"); }
    finally { setCek(false); }
  };

  return (
    <div className="-mt-4 rounded-t-3xl bg-bg px-5 pt-6 md:mt-0 md:min-h-dvh md:rounded-none md:px-10 md:pt-12 xl:px-16">
      <p className="max-w-xl text-sm text-ink-2">
        {nama ? `Kak ${nama}, punya` : "Punya"} kode voucher potongan harga? Masukkan di sini, atau lewati.
      </p>
      <div className="mt-4 flex max-w-xl gap-2">
        <Input
          value={kode}
          onChange={(e) => { setKode(e.target.value.toUpperCase()); setErr(""); }}
          placeholder="Contoh: BADAKBARU"
          className="tnum uppercase"
          autoCapitalize="characters"
        />
        <Button variant="secondary" loading={cek} onClick={pakai} disabled={!kode.trim()}>
          Pakai
        </Button>
      </div>
      {err && <p className="mt-2 text-[13px] text-neg">{err}</p>}
      {voucher && (
        <div className="mt-4 flex max-w-xl items-center gap-3 rounded-2xl border border-line bg-card p-4">
          <TicketPercent size={18} strokeWidth={1.5} className="text-brass-ink" />
          <div className="flex-1">
            <p className="tnum font-medium">{voucher.kode}</p>
            <p className="tnum text-[13px] text-ink-3">
              Hemat {rupiah(hitungDiskon(voucher, subtotal))}
              {voucher.happyHour && ` · Happy hour ${voucher.jamMulai}–${voucher.jamSelesai} WIB`}
            </p>
          </div>
          <button onClick={() => { setVoucher(null); setKode(""); }} className="text-sm text-ink-3 hover:text-ink">
            Hapus
          </button>
        </div>
      )}
      <BarBawah>
        <Button
          size="lg"
          className="w-full"
          loading={kirim}
          onClick={async () => {
            setKirim(true);
            try { await onNext(); } catch { setErr("Gagal membuat pesanan. Periksa koneksi lalu coba lagi"); setKirim(false); }
          }}
        >
          {voucher ? "Lihat total pembayaran" : "Lewati, lihat total"}
        </Button>
      </BarBawah>
    </div>
  );
}

/* ---------- 5. Bayar & status ---------- */

const QRIS_DEMO = "/qris-demo.svg";

function LayarBayar({ order, settings, onBaru }: { order: Order; settings: Settings; onBaru: () => void }) {
  const qris = settings.qrisUrl || QRIS_DEMO;
  const [zoom, setZoom] = useState(false);
  const unduhQris = useCallback(async () => {
    try {
      const r = await fetch(qris);
      const b = await r.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = qris.endsWith(".svg") ? "QRIS-Badak-Haircut.svg" : "QRIS-Badak-Haircut.png";
      a.click();
    } catch {
      window.open(qris, "_blank");
    }
  }, [qris]);

  if (order.status === "lunas") {
    return (
      <main className="mx-auto min-h-dvh max-w-md bg-bg px-5 pb-12 pt-[max(40px,env(safe-area-inset-top))] md:pt-16">
        <div className="enter text-center">
          <CheckCircle2 size={44} strokeWidth={1.25} className="mx-auto text-pos" />
          <h1 className="mt-4 font-display text-[30px] leading-tight">Pembayaran diterima</h1>
          <p className="mt-1 text-sm text-ink-2">
            {order.tamu ? "Terima kasih" : `Terima kasih, Kak ${namaPanggilan(order.nama)}`}. Silakan duduk, barber segera melayani.
          </p>
        </div>
        {order.tamu ? (
          <div className="enter mt-8 rounded-2xl border border-line bg-card p-4 text-sm text-ink-2">
            Transaksi ini tanpa nomor WA, jadi tidak ada poin. Kunjungan berikutnya isi nama & WA supaya poin terkumpul dan bisa pakai voucher.
          </div>
        ) : (
        <div className="enter mt-8">
          <KartuMember nama={order.nama} poin={order.saldoPoin ?? 0} />
          <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
            <span className="text-sm text-ink-2">Poin dari transaksi ini</span>
            <span className="tnum font-medium text-pos">+{angka(order.poinDidapat ?? 0)}</span>
          </div>
          {order.redeem && (
            <div className="mt-2 flex items-center justify-between rounded-2xl border border-line bg-card px-4 py-3">
              <span className="text-sm text-ink-2">Ditukar: {order.redeem.nama}</span>
              <span className="tnum font-medium text-neg">−{angka(order.redeem.poin)}</span>
            </div>
          )}
        </div>
        )}
        <Rincian order={order} />
        <div className={cx("mt-6 grid gap-2", order.tamu ? "grid-cols-1" : "grid-cols-2")}>
          {!order.tamu && (
            <Link href={`/poin/?wa=${order.wa}`} className="contents">
              <Button variant="secondary">Riwayat poin</Button>
            </Link>
          )}
          <Button onClick={onBaru}>Selesai</Button>
        </div>
      </main>
    );
  }

  if (order.status === "batal") {
    return (
      <main className="mx-auto min-h-dvh max-w-md bg-bg px-5 pt-16 text-center">
        <XCircle size={44} strokeWidth={1.25} className="mx-auto text-neg" />
        <h1 className="mt-4 font-display text-[28px]">Pesanan dibatalkan</h1>
        <p className="mt-1 text-sm text-ink-2">{order.alasanBatal || "Dibatalkan oleh kasir."}</p>
        <Button className="mt-8" onClick={onBaru}>Buat pesanan baru</Button>
      </main>
    );
  }

  return (
    <main className="min-h-dvh bg-espresso px-5 pb-12 pt-[max(24px,env(safe-area-inset-top))] md:px-10 md:pt-10">
     <div className="mx-auto max-w-md md:max-w-4xl">
      <div className="flex items-center justify-between text-cream">
        <Logo size={40} />
        <span className="flex items-center gap-2 text-[13px] text-cream/70">
          <Clock size={14} strokeWidth={1.5} />
          Menunggu konfirmasi kasir
        </span>
      </div>

      <p className="mt-6 text-cream">
        <span className="text-brass">{sapaanWaktu()}{order.tamu ? "" : `, Kak ${namaPanggilan(order.nama)}`}!</span>{" "}
        <span className="text-cream/80">Tinggal satu langkah lagi, silakan bayar lewat QRIS di bawah.</span>
      </p>

      <div className="nota-edge enter mt-4 bg-card px-5 py-7 md:grid md:grid-cols-2 md:gap-10 md:px-10 md:py-10">
       <div>
        <p className="text-center text-[13px] text-ink-3">Total bayar</p>
        <p className="tnum mt-1 text-center font-display text-[40px] leading-none">{rupiah(order.total)}</p>
        {order.kodeUnik > 0 && (
          <p className="mt-2 text-center text-[13px] text-ink-3">
            Bayar persis sampai angka terakhir, ada potongan kode unik {rupiah(order.kodeUnik)}
          </p>
        )}

        <div className="my-6 border-t border-dashed border-ink/15" />
        <div className="hidden md:block"><Rincian order={order} polos /></div>
       </div>
       <div>
        <div className="my-6 border-t border-dashed border-ink/15 md:hidden" />

        {qris ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <button type="button" onClick={() => setZoom(true)} className="mx-auto block w-full max-w-[280px]" aria-label="Perbesar QRIS">
              <img src={qris} alt="QRIS Badak Haircut" className="w-full rounded-lg" />
            </button>
            <p className="mt-2 text-center text-[13px] text-ink-3">Ketuk QRIS untuk memperbesar</p>
            {zoom && (
              <div onClick={() => setZoom(false)} className="fixed inset-0 z-50 flex cursor-zoom-out flex-col items-center justify-center bg-white p-4">
                <img src={qris} alt="QRIS diperbesar" className="max-h-[80dvh] w-full max-w-[460px] object-contain" />
                <p className="tnum mt-3 text-lg font-medium text-ink">{rupiah(order.total)}</p>
                <p className="mt-1 text-[13px] text-ink-3">Ketuk di mana saja untuk menutup</p>
              </div>
            )}
            {!settings.qrisUrl && (
              <p className="mt-2 text-center text-[12px] font-medium text-neg">QRIS contoh, belum bisa dipakai membayar</p>
            )}
            <button
              onClick={unduhQris}
              className="mx-auto mt-3 flex items-center gap-2 text-sm font-medium text-brass-ink"
            >
              <Download size={16} strokeWidth={1.5} />
              Simpan gambar QRIS
            </button>
            <p className="mt-2 text-center text-[13px] text-ink-3">
              Buka m-banking atau e-wallet, pilih scan dari galeri, lalu masukkan nominal di atas.
            </p>
          </>
        ) : (
          <p className="text-center text-sm text-ink-2">Silakan scan QRIS yang tersedia di meja kasir.</p>
        )}

        <div className="md:hidden">
          <div className="my-6 border-t border-dashed border-ink/15" />
          <Rincian order={order} polos />
        </div>
       </div>
      </div>

      <p className="mt-6 text-center text-[13px] text-cream/60">
        Halaman ini berubah otomatis setelah kasir mengonfirmasi pembayaran. Jangan ditutup.
      </p>
     </div>
    </main>
  );
}

function Rincian({ order, polos }: { order: Order; polos?: boolean }) {
  const isi = (
    <div className="space-y-2 text-sm">
      {order.items.map((i) => (
        <div key={i.id} className="flex justify-between gap-4">
          <span className="text-ink-2">
            {i.nama}
            {i.qty > 1 && <span className="tnum"> × {i.qty}</span>}
          </span>
          <span className="tnum">{rupiah(i.harga * i.qty)}</span>
        </div>
      ))}
      {order.diskon > 0 && (
        <div className="flex justify-between text-ink-2">
          <span>Voucher {order.voucherKode}</span>
          <span className="tnum">−{rupiah(order.diskon)}</span>
        </div>
      )}
      {order.kodeUnik > 0 && (
        <div className="flex justify-between text-ink-2">
          <span>Kode unik</span>
          <span className="tnum">−{rupiah(order.kodeUnik)}</span>
        </div>
      )}
      <div className="flex justify-between border-t border-line pt-2 font-medium">
        <span>Total</span>
        <span className="tnum">{rupiah(order.total)}</span>
      </div>
      <div className="flex justify-between pt-1 text-[13px] text-ink-3">
        <span>{order.nota ?? `Meja ${order.meja}`}</span>
        <span className="tnum">{order.tamu ? "Tamu" : tampilWa(order.wa)}</span>
      </div>
    </div>
  );
  return polos ? isi : <Card className="mt-6 p-4">{isi}</Card>;
}
