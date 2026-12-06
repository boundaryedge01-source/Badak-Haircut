"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { Splash } from "@/components/Splash";
import { isNative } from "@/lib/native";
import { QrCode, Wallet } from "lucide-react";
import { ambilPromoAktif } from "@/lib/data";
import type { Promo } from "@/lib/types";
import { Logo } from "@/components/ui";

export default function Beranda() {
  const router = useRouter();
  const [promo, setPromo] = useState<Promo[]>([]);
  const [web, setWeb] = useState(false);
  const [bukaKode, setBukaKode] = useState(false);
  const [kode, setKode] = useState("");

  useEffect(() => {
    // Di aplikasi Android: tanpa layar customer, langsung ke kasir (sudah login) atau login staf
    if (isNative()) {
      // tahan layar pembuka sampai animasi selesai, lalu ke tujuan
      const mulai = Date.now();
      let t: ReturnType<typeof setTimeout>;
      const off = onAuthStateChanged(auth, (u) => {
        clearTimeout(t);
        t = setTimeout(() => router.replace(u ? "/kasir/" : "/login/"), Math.max(0, 2300 - (Date.now() - mulai)));
      });
      return () => { off(); clearTimeout(t); };
    }
    setWeb(true);
    ambilPromoAktif().then(setPromo).catch(() => {});
  }, [router]);

  if (!web) return <Splash />;

  return (
    <main className="min-h-dvh bg-espresso px-5 pb-8 pt-[max(48px,env(safe-area-inset-top))] text-cream md:px-10 md:py-12">
     <div className="mx-auto flex min-h-[calc(100dvh-80px)] max-w-md flex-col md:grid md:max-w-5xl md:grid-cols-2 md:items-center md:gap-12 xl:gap-20">
      <div className="enter flex flex-col items-center text-center md:items-start md:text-left">
        <div className="md:hidden"><Logo size={168} /></div>
        <div className="hidden md:block"><Logo size={240} /></div>
        <h1 className="mt-8 font-display text-[34px] leading-[1.1] md:text-[48px] xl:text-[56px]">Potong rapi, poin terkumpul</h1>
        <p className="mt-3 max-w-xs text-[15px] text-cream/70">
          Pesan layanan dari meja, bayar lewat QRIS, dan tukar poin dengan merchandise Badak Haircut.
        </p>
      </div>

      <div className="md:space-y-6">
      <div className="enter mt-10 space-y-2 md:mt-0">
        <button
          type="button"
          onClick={() => setBukaKode(!bukaKode)}
          aria-expanded={bukaKode}
          className="flex w-full items-center gap-4 rounded-2xl bg-white/6 p-4 text-left transition-colors duration-150 hover:bg-white/10"
        >
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-brass text-espresso">
            <QrCode size={20} strokeWidth={1.5} />
          </div>
          <div>
            <p className="font-medium">Mau potong sekarang</p>
            <p className="text-[13px] text-cream/60">Scan QR di meja, atau ketik kode meja</p>
          </div>
        </button>
        {bukaKode && (
          <form
            onSubmit={(e) => { e.preventDefault(); if (kode.trim()) router.push(`/pesan/?s=${encodeURIComponent(kode.trim().toUpperCase())}`); }}
            className="flex gap-2 rounded-2xl bg-white/6 p-3"
          >
            <input
              autoFocus
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="Kode meja"
              className="h-11 min-w-0 flex-1 rounded-xl bg-white/10 px-4 uppercase text-cream placeholder:normal-case placeholder:text-cream/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brass"
            />
            <button type="submit" disabled={!kode.trim()} className="h-11 rounded-xl bg-brass px-5 font-medium text-espresso disabled:opacity-50">
              Lanjut
            </button>
          </form>
        )}
        <Link href="/poin/" className="flex items-center gap-4 rounded-2xl bg-white/6 p-4 transition-colors duration-150 hover:bg-white/10">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-brass">
            <Wallet size={20} strokeWidth={1.5} />
          </div>
          <div>
            <p className="font-medium">Cek poin & promo</p>
            <p className="text-[13px] text-cream/60">Pakai nomor WhatsApp kamu</p>
          </div>
        </Link>
      </div>

      {promo[0] && (
        <div className="enter mt-6 rounded-2xl border border-brass/25 p-4">
          <p className="text-[13px] text-brass">Promo</p>
          <p className="mt-0.5 font-medium">{promo[0].judul}</p>
          {promo[0].deskripsi && <p className="mt-1 text-[13px] text-cream/60">{promo[0].deskripsi}</p>}
        </div>
      )}

      </div>

      <div className="mt-auto pt-10 text-center md:col-span-2 md:mt-0 md:pt-0 md:text-left">
        <Link href="/login/" className="text-[13px] text-cream/40 hover:text-cream/70">
          Masuk staf
        </Link>
      </div>
     </div>
    </main>
  );
}
