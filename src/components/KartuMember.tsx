import { angka } from "@/lib/format";
import { Badge, Logo } from "./ui";

/** Momen utama layar customer: kartu member espresso dengan angka poin kuningan */
export function KartuMember({
  nama, poin, baru, kunjungan,
}: { nama: string; poin: number; baru?: boolean; kunjungan?: number }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-espresso p-5 text-cream shadow-[0_8px_24px_rgb(35_25_18/0.18)]">
      {/* kilau kuningan tipis seperti pelat emboss */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgb(255_255_255/0.06),transparent_45%)]" />
      <div className="pointer-events-none absolute -right-10 -top-10 size-44 rounded-full border border-brass/20" />
      <div className="pointer-events-none absolute -right-4 -top-4 size-32 rounded-full border border-brass/15" />
      <div className="relative flex items-start justify-between">
        <div>
          <p className="text-[13px] text-cream/60">Member Badak</p>
          <p className="mt-0.5 text-lg font-medium">{nama || "Pelanggan"}</p>
        </div>
        {baru ? <Badge tone="brass">Member baru</Badge> : (
          <span className="tnum text-[13px] text-cream/60">{kunjungan}× datang</span>
        )}
      </div>
      <div className="relative mt-8 flex items-end justify-between">
        <div>
          <p className="text-[13px] text-cream/60">Saldo poin</p>
          <p className="tnum font-display text-[44px] leading-none text-brass">{angka(poin)}</p>
        </div>
        <Logo size={44} />
      </div>
    </div>
  );
}

