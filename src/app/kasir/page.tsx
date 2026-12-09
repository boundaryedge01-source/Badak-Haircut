"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { collection, onSnapshot, query, Timestamp, where } from "firebase/firestore";
import { AlertTriangle, Bell, Camera, Gift, Images, LayoutDashboard, RotateCcw, Users } from "lucide-react";
import { db } from "@/lib/firebase";
import { ambilLayanan, ambilSettings, batalkanOrder, konfirmasiLunas } from "@/lib/data";
import { angka, awalHari, isoHari, jam, rupiah, tampilWa } from "@/lib/format";
import { blobKeDataUrl, kompresFoto } from "@/lib/image";
import { kasirNav } from "@/lib/nav";
import { useStaff } from "@/lib/useStaff";
import { beritahuNotif, siapkanNotif } from "@/lib/notif";
import { daftarkanPush, pushAktif } from "@/lib/push";
import type { Layanan, Order, Settings } from "@/lib/types";
import { StaffShell } from "@/components/StaffShell";
import { GaleriCustomer } from "@/components/GaleriCustomer";
import { Badge, Button, Card, cx, Empty, Field, Input, Sheet, Spinner } from "@/components/ui";

export default function KasirAntrean() {
  const { user, staff, loading, keluar } = useStaff("kasir");
  const [antrean, setAntrean] = useState<Order[] | null>(null);
  const [lunasHariIni, setLunasHariIni] = useState<Order[]>([]);
  const [pilih, setPilih] = useState<Order | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [layanan, setLayanan] = useState<Layanan[]>([]);
  const jumlahLama = useRef<number | null>(null);
  const [hasilTes, setHasilTes] = useState("");
  const [hasilPush, setHasilPush] = useState("");

  useEffect(() => { siapkanNotif(); }, []);
  useEffect(() => { if (user) daftarkanPush(user.uid).then(setHasilPush); }, [user]);

  useEffect(() => {
    if (loading) return;
    ambilSettings().then(setSettings);
    ambilLayanan(true).then(setLayanan);
    const u1 = onSnapshot(query(collection(db, "orders"), where("status", "==", "menunggu")), (s) => {
      const list = s.docs
        .map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }))
        .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
      // dorong (FCM) yang menampilkan notifikasi saat aplikasi di latar belakang; di layar depan pakai notifikasi lokal
      if (jumlahLama.current !== null && list.length > jumlahLama.current && (!pushAktif() || document.visibilityState === "visible")) {
        const baru = list[list.length - 1];
        beritahuNotif("order", "Transaksi baru", `${baru.nama} · ${rupiah(baru.total)} · Meja ${baru.meja || "-"}`);
      }
      jumlahLama.current = list.length;
      setAntrean(list);
      setPilih((p) => (p ? list.find((x) => x.id === p.id) ?? null : null));
    });
    const u2 = onSnapshot(
      query(collection(db, "orders"), where("paidAt", ">=", Timestamp.fromDate(awalHari(isoHari())))),
      (s) => setLunasHariIni(s.docs.map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }))),
    );
    return () => { u1(); u2(); };
  }, [loading]);

  const omzet = lunasHariIni.reduce((t, o) => t + o.total, 0);

  return (
    <StaffShell
      nav={kasirNav}
      staff={staff}
      onLogout={keluar}
      title="Antrean pembayaran"
      actions={
        <>
          <button
            type="button"
            onClick={async () => { const h = await beritahuNotif("order", "Tes notifikasi", "Kalau ini muncul dan berbunyi, notifikasi sudah aktif"); setHasilTes(`${h}. ${hasilPush}`); }}
            className="flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm text-ink-2 hover:bg-raised"
          >
            <Bell size={16} strokeWidth={1.5} /> Tes bunyi
          </button>
          {staff?.role === "admin" && (
            <Link href="/admin/" className="hidden h-9 items-center gap-2 rounded-lg border border-line px-3 text-sm text-ink-2 hover:bg-raised sm:flex">
              <LayoutDashboard size={16} strokeWidth={1.5} /> Admin
            </Link>
          )}
        </>
      }
    >
      {hasilTes && <p className="mb-3 rounded-lg bg-raised px-3 py-2 text-[13px] text-ink-2">{hasilTes}</p>}
      {loading || !antrean ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 md:gap-6 xl:grid-cols-[1fr_300px]">
          <section>
            {antrean.length === 0 ? (
              <Card>
                <Empty
                  icon={<Users size={24} strokeWidth={1.5} />}
                  title="Belum ada yang menunggu bayar"
                  text="Pesanan dari QR meja muncul di sini secara otomatis, lengkap dengan bunyi notifikasi."
                />
              </Card>
            ) : (
              <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {antrean.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setPilih(o)}
                    className="enter rounded-2xl border border-line bg-card p-4 text-left transition-colors duration-150 hover:border-brass-ink/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{o.nama}</p>
                        <p className="tnum text-[13px] text-ink-3">{o.tamu ? "Tanpa data · tanpa poin" : tampilWa(o.wa)}</p>
                      </div>
                      <span className="tnum shrink-0 text-[13px] text-ink-3">{jam(o.createdAt)}</span>
                    </div>
                    <p className="mt-3 truncate text-sm text-ink-2">
                      {o.items.map((i) => (i.qty > 1 ? `${i.nama} ×${i.qty}` : i.nama)).join(", ")}
                    </p>
                    <div className="mt-4 flex items-end justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Badge>Meja {o.meja}</Badge>
                        {o.redeem && <Badge tone="brass">Tukar poin</Badge>}
                        {o.voucherKode && <Badge>Voucher {o.voucherKode}</Badge>}
                        {o.tamu && <Badge tone="neg">Tamu</Badge>}
                      </div>
                      <p className="tnum text-xl font-medium">{rupiah(o.total)}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <aside className="order-first grid h-fit grid-cols-2 gap-3 xl:order-none xl:grid-cols-1">
            <Card className="p-5">
              <p className="text-sm text-ink-3">Lunas hari ini</p>
              <p className="tnum mt-1 text-[28px] font-medium leading-none">{rupiah(omzet)}</p>
              <p className="tnum mt-2 text-[13px] text-ink-3">{lunasHariIni.length} transaksi</p>
            </Card>
            <Card className="p-5">
              <p className="text-sm text-ink-3">Menunggu bayar</p>
              <p className="tnum mt-1 text-[28px] font-medium leading-none">{antrean.length}</p>
            </Card>
          </aside>
        </div>
      )}

      {pilih && settings && user && staff && (
        <SheetKonfirmasi
          order={pilih}
          settings={settings}
          layanan={layanan}
          onClose={() => setPilih(null)}
          kasir={{ uid: user.uid, nama: staff.nama }}
        />
      )}
    </StaffShell>
  );
}

const LABEL_FOTO = ["Depan", "Samping", "Belakang"];

function SheetKonfirmasi({
  order, settings, layanan, onClose, kasir,
}: {
  order: Order;
  settings: Settings;
  layanan: Layanan[];
  onClose: () => void;
  kasir: { uid: string; nama: string };
}) {
  const [foto, setFoto] = useState<(Blob | null)[]>([null, null, null]);
  const [preview, setPreview] = useState<string[]>(["", "", ""]);
  const [bukti, setBukti] = useState("");
  const [proses, setProses] = useState<"" | "upload" | "simpan">("");
  const [err, setErr] = useState("");
  const [lihatGaleri, setLihatGaleri] = useState(false);
  const [batal, setBatal] = useState(false);
  const [alasan, setAlasan] = useState("");

  // Cocokkan harga dengan daftar layanan saat ini, jaga-jaga harga diubah dari sisi customer
  const selisih = useMemo(() => {
    const salah = order.items.filter((i) => {
      const l = layanan.find((x) => x.id === i.id);
      return !l || l.harga !== i.harga;
    });
    return salah.map((i) => i.nama);
  }, [order.items, layanan]);

  const ambilFoto = async (idx: number, file?: File) => {
    if (!file) return;
    const b = await kompresFoto(file);
    setFoto((f) => f.map((x, i) => (i === idx ? b : x)));
    setPreview((p) => p.map((x, i) => (i === idx ? URL.createObjectURL(b) : x)));
  };

  const lengkap = foto.every(Boolean) && (!order.redeem || bukti.trim().length > 0);

  const sukses = async () => {
    setErr("");
    try {
      setProses("upload");
      const urls = await Promise.all(foto.map((b) => blobKeDataUrl(b!)));
      setProses("simpan");
      await konfirmasiLunas({
        order,
        fotoUrls: urls,
        buktiRedeem: bukti.trim(),
        kasirUid: kasir.uid,
        kasirNama: kasir.nama,
        rupiahPerPoin: settings.rupiahPerPoin,
      });
      onClose();
    } catch (e) {
      setErr((e as Error).message || "Gagal menyimpan, coba lagi");
      setProses("");
    }
  };

  return (
    <Sheet open onClose={onClose} title={`${order.nama} · Meja ${order.meja}`} wide>
      <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
      <div>
      <div className="nota-edge bg-card px-4 py-5">
        <p className="text-center text-[13px] text-ink-3">Cocokkan dengan notifikasi BNI</p>
        <p className="tnum mt-1 text-center font-display text-[36px] leading-none">{rupiah(order.total)}</p>
        <div className="mt-4 space-y-1.5 border-t border-dashed border-ink/15 pt-4 text-sm">
          {order.items.map((i) => (
            <div key={i.id} className="flex justify-between gap-4">
              <span className="text-ink-2">{i.nama}{i.qty > 1 && ` × ${i.qty}`}</span>
              <span className="tnum">{rupiah(i.harga * i.qty)}</span>
            </div>
          ))}
          {order.diskon > 0 && (
            <div className="flex justify-between text-ink-2"><span>Voucher {order.voucherKode}</span><span className="tnum">−{rupiah(order.diskon)}</span></div>
          )}
          {order.kodeUnik > 0 && (
            <div className="flex justify-between text-ink-2"><span>Kode unik</span><span className="tnum">−{rupiah(order.kodeUnik)}</span></div>
          )}
        </div>
        <p className="tnum mt-3 text-center text-[12px] text-ink-3">
          {order.tamu ? "Tamu (tanpa nama & WA, tanpa poin)" : tampilWa(order.wa)} · Sales {order.salesNama} ({order.salesKode})
        </p>
      </div>

      {selisih.length > 0 && (
        <div className="mt-3 flex gap-2 rounded-xl bg-[#f6e4e2] p-3 text-[13px] text-neg">
          <AlertTriangle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" />
          Harga tidak sama dengan daftar layanan: {selisih.join(", ")}. Periksa sebelum konfirmasi.
        </div>
      )}

      {!order.tamu && (
      <button
        onClick={() => setLihatGaleri((v) => !v)}
        className="mt-4 flex w-full items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm"
      >
        <span className="flex items-center gap-2"><Images size={16} strokeWidth={1.5} className="text-ink-3" /> Riwayat gaya rambut</span>
        <span className="text-ink-3">{lihatGaleri ? "Tutup" : "Lihat"}</span>
      </button>
      )}
      {lihatGaleri && !order.tamu && <div className="mt-3"><GaleriCustomer wa={order.wa} /></div>}
      </div>

      <div className="mt-5 md:mt-0">
      <div>
        <p className="mb-2 text-sm font-medium">Foto rambut <span className="font-normal text-ink-3">· wajib 3</span></p>
        <div className="grid grid-cols-3 gap-2">
          {LABEL_FOTO.map((label, i) => (
            <label
              key={label}
              className={cx(
                "relative flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-xl border text-[13px]",
                preview[i] ? "border-transparent" : "border-dashed border-ink/20 bg-raised text-ink-3",
              )}
            >
              {preview[i] ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview[i]} alt={label} className="absolute inset-0 size-full object-cover" />
                  <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-md bg-espresso/80 px-1.5 py-0.5 text-[11px] text-cream">
                    <RotateCcw size={11} strokeWidth={1.75} /> {label}
                  </span>
                </>
              ) : (
                <>
                  <Camera size={20} strokeWidth={1.5} />
                  {label}
                </>
              )}
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => ambilFoto(i, e.target.files?.[0])}
              />
            </label>
          ))}
        </div>
      </div>

      {order.redeem && (
        <div className="mt-5 rounded-xl border border-line bg-card p-4">
          <div className="flex items-start gap-3">
            <Gift size={18} strokeWidth={1.5} className="mt-0.5 text-brass-ink" />
            <div className="text-sm">
              <p className="font-medium">Tukar {angka(order.redeem.poin)} poin → {order.redeem.nama}</p>
              <p className="text-[13px] text-ink-3">Disetujui customer dari HP-nya pukul {jam(order.redeem.disetujuiAt)}</p>
            </div>
          </div>
          <div className="mt-3">
            <Field label="Nomor bukti redeem" hint="Wajib diisi sebelum merchandise diserahkan">
              <Input value={bukti} onChange={(e) => setBukti(e.target.value)} placeholder="Contoh: RDM-0012" />
            </Field>
          </div>
        </div>
      )}

      {err && <p className="mt-4 text-[13px] text-neg">{err}</p>}

      <div className="mt-6 grid grid-cols-[auto_1fr] gap-2">
        <Button variant="danger" onClick={() => setBatal(true)} disabled={!!proses}>Batalkan</Button>
        <Button size="lg" onClick={sukses} disabled={!lengkap} loading={!!proses}>
          {proses === "upload" ? "Memproses foto" : proses === "simpan" ? "Menyimpan" : "Sukses, sudah dibayar"}
        </Button>
      </div>
      {!lengkap && !proses && (
        <p className="mt-2 text-center text-[12px] text-ink-3">
          Lengkapi 3 foto{order.redeem ? " dan nomor bukti redeem" : ""} untuk mengaktifkan tombol Sukses
        </p>
      )}

      {batal && (
        <div className="mt-5 space-y-3 rounded-xl border border-line bg-card p-4">
          <Field label="Alasan pembatalan">
            <Input value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: customer batal, salah pilih layanan" />
          </Field>
          <Button
            variant="danger"
            className="w-full"
            disabled={!alasan.trim()}
            onClick={async () => { await batalkanOrder(order.id, alasan.trim(), kasir.nama); onClose(); }}
          >
            Konfirmasi batal
          </Button>
        </div>
      )}
      </div>
      </div>
    </Sheet>
  );
}
