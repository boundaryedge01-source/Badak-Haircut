import {
  collection, doc, getDoc, getDocs, increment, orderBy, query, runTransaction,
  serverTimestamp, Timestamp, updateDoc, where,
} from "firebase/firestore";
import { db } from "./firebase";
import { keMenit, kodeNotaHari, NAMA_HARI, waktuWib } from "./format";
import {
  DEFAULT_SETTINGS, rapikanVoucher, type Layanan, type Order, type OrderItem, type Promo,
  type Sales, type Settings, type Voucher,
} from "./types";

export async function ambilSettings(): Promise<Settings> {
  const s = await getDoc(doc(db, "settings", "main"));
  return { ...DEFAULT_SETTINGS, ...(s.exists() ? (s.data() as Partial<Settings>) : {}) };
}

export async function ambilLayanan(semua = false): Promise<Layanan[]> {
  const snap = await getDocs(query(collection(db, "layanan"), orderBy("urutan")));
  const list = snap.docs.map((d) => ({ ...(d.data() as Omit<Layanan, "id">), id: d.id }));
  return semua ? list : list.filter((l) => l.aktif);
}

export async function ambilSales(kode: string): Promise<Sales | null> {
  if (!kode) return null;
  const s = await getDoc(doc(db, "sales", kode.toUpperCase()));
  return s.exists() ? (s.data() as Sales) : null;
}

export async function ambilPromoAktif(): Promise<Promo[]> {
  const snap = await getDocs(query(collection(db, "promos"), where("aktif", "==", true)));
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<Promo, "id">), id: d.id }))
    .sort((a, b) => a.urutan - b.urutan);
}

export function hitungSubtotal(items: OrderItem[]) {
  return items.reduce((t, i) => t + i.harga * i.qty, 0);
}

export function hitungDiskon(v: Voucher, subtotal: number) {
  const d = v.tipe === "persen" ? Math.floor((subtotal * v.nilai) / 100) : v.nilai;
  return Math.min(d, subtotal);
}

/** Teks jam happy hour, mis. "11:00–15:00 WIB (Sen, Sel)" */
export function teksHappyHour(v: Voucher) {
  const hari = v.hari.length && v.hari.length < 7 ? ` (${[...v.hari].sort().map((h) => NAMA_HARI[h]).join(", ")})` : "";
  return `${v.jamMulai}–${v.jamSelesai} WIB${hari}`;
}

/**
 * Aturan voucher dalam satu tempat. Dipakai di HP customer (waktu HP) dan
 * dicek ulang saat kasir klik Sukses memakai jam pesanan dibuat dari server,
 * jadi mengubah jam HP tidak bisa membuka voucher happy hour.
 * Hasil: null = boleh, string = alasan ditolak.
 */
export function validasiVoucher(v: Voucher, subtotal: number, waktu: Date, dipakaiWaIni = 0): string | null {
  if (!v.aktif) return "Voucher sudah tidak aktif";
  if (v.mulai && waktu.getTime() < v.mulai.toMillis())
    return `Voucher baru berlaku mulai ${v.mulai.toDate().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}`;
  if (v.sampai && waktu.getTime() > v.sampai.toMillis()) return "Voucher sudah lewat masa berlaku";
  if (v.kuota > 0 && v.terpakai >= v.kuota) return "Kuota voucher sudah habis";
  if (v.maksPerCustomer > 0 && dipakaiWaIni >= v.maksPerCustomer)
    return v.maksPerCustomer === 1
      ? "Voucher ini sudah pernah kamu pakai"
      : `Voucher ini maksimal ${v.maksPerCustomer}× per customer dan jatahmu sudah habis`;
  if (v.happyHour) {
    const w = waktuWib(waktu);
    if (v.hari.length && !v.hari.includes(w.hari)) return `Voucher happy hour hanya berlaku ${teksHappyHour(v)}`;
    const a = keMenit(v.jamMulai);
    const b = keMenit(v.jamSelesai);
    // dukung rentang lewat tengah malam, mis. 22:00–02:00
    const masuk = a <= b ? w.menit >= a && w.menit < b : w.menit >= a || w.menit < b;
    if (!masuk) return `Voucher happy hour hanya berlaku pukul ${teksHappyHour(v)}`;
  }
  if (subtotal < v.minBelanja) return `Minimal transaksi ${v.minBelanja.toLocaleString("id-ID")} untuk voucher ini`;
  return null;
}

/** Berapa kali nomor WA ini sudah memakai voucher (yang lunas) */
async function jumlahPakaiWa(kode: string, wa: string) {
  if (!wa) return 0;
  const s = await getDoc(doc(db, "vouchers", kode, "pemakai", wa));
  return s.exists() ? ((s.data().n as number) || 0) : 0;
}

/** Cek voucher; hasilnya pesan error (string) atau voucher yang valid */
export async function cekVoucher(kodeInput: string, subtotal: number, wa = ""): Promise<Voucher | string> {
  const kode = kodeInput.trim().toUpperCase();
  if (!kode) return "Masukkan kode voucher";
  const s = await getDoc(doc(db, "vouchers", kode));
  if (!s.exists()) return "Kode voucher tidak ditemukan";
  const v = rapikanVoucher(s.data() as Partial<Voucher>);
  const dipakai = v.maksPerCustomer > 0 ? await jumlahPakaiWa(kode, wa) : 0;
  return validasiVoucher(v, subtotal, new Date(), dipakai) ?? v;
}

export const poinDari = (nominal: number, rupiahPerPoin: number) =>
  rupiahPerPoin > 0 ? Math.floor(Math.max(0, nominal) / rupiahPerPoin) : 0;

/**
 * Kasir menekan Sukses: buat nomor nota, tambah/kurangi poin, catat mutasi,
 * pakai kuota voucher, dan tandai order lunas. Semua dalam satu transaksi.
 */
export async function konfirmasiLunas(opts: {
  order: Order;
  fotoUrls: string[];
  buktiRedeem: string;
  kasirUid: string;
  kasirNama: string;
  rupiahPerPoin: number;
}) {
  const { order, fotoUrls, buktiRedeem, kasirUid, kasirNama, rupiahPerPoin } = opts;
  const hari = kodeNotaHari();
  const tamu = !!order.tamu || !order.wa;
  const orderRef = doc(db, "orders", order.id);
  const counterRef = doc(db, "counters", `nota-${hari}`);
  const custRef = tamu ? null : doc(db, "customers", order.wa);
  const voucherRef = order.voucherKode ? doc(db, "vouchers", order.voucherKode) : null;
  const pemakaiRef = voucherRef && !tamu ? doc(db, "vouchers", order.voucherKode!, "pemakai", order.wa) : null;

  return runTransaction(db, async (tx) => {
    const [oSnap, cSnap, kSnap, vSnap, pSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(counterRef),
      custRef ? tx.get(custRef) : Promise.resolve(null),
      voucherRef ? tx.get(voucherRef) : Promise.resolve(null),
      pemakaiRef ? tx.get(pemakaiRef) : Promise.resolve(null),
    ]);
    if (!oSnap.exists() || oSnap.data().status !== "menunggu")
      throw new Error("Transaksi ini sudah diproses atau dibatalkan");

    const n = (cSnap.exists() ? (cSnap.data().n as number) : 0) + 1;
    const nota = `BDK-${hari}-${String(n).padStart(3, "0")}`;
    const now = Timestamp.now();

    // Tamu (lewati nama & WA): tanpa poin, tanpa voucher, tanpa data pelanggan
    if (tamu) {
      if (order.voucherKode || order.diskon > 0 || order.redeem)
        throw new Error("Pesanan tamu tidak boleh memakai voucher atau tukar poin. Batalkan pesanan ini");
      tx.set(counterRef, { n }, { merge: true });
      tx.update(orderRef, {
        status: "lunas", nota, poinDidapat: 0, saldoPoin: 0, fotoUrls,
        buktiRedeem: "", kasirUid, kasirNama, paidAt: serverTimestamp(),
      });
      return { nota, poinDidapat: 0, saldoAkhir: 0 };
    }

    // Cek ulang voucher memakai jam pesanan dibuat (jam server), bukan jam HP
    if (voucherRef) {
      if (!vSnap?.exists()) throw new Error(`Voucher ${order.voucherKode} sudah dihapus. Batalkan lalu minta customer pesan ulang`);
      const v = rapikanVoucher(vSnap.data() as Partial<Voucher>);
      const dipakai = pSnap?.exists() ? ((pSnap.data().n as number) || 0) : 0;
      const alasan = validasiVoucher(v, order.subtotal, order.createdAt.toDate(), dipakai);
      if (alasan) throw new Error(`Voucher ${v.kode} ditolak: ${alasan}. Batalkan lalu minta customer pesan ulang tanpa voucher`);
      if (hitungDiskon(v, order.subtotal) !== order.diskon)
        throw new Error("Potongan voucher di pesanan tidak sesuai aturan voucher. Batalkan pesanan ini");
    } else if (order.diskon > 0) {
      throw new Error("Ada potongan tanpa kode voucher. Batalkan pesanan ini");
    }

    const kSnapAda = !!kSnap?.exists();
    const saldoAwal = kSnapAda ? (kSnap!.data().poin as number) || 0 : 0;
    const poinRedeem = order.redeem?.poin ?? 0;
    if (poinRedeem > saldoAwal) throw new Error(`Poin pelanggan tidak cukup untuk redeem (saldo ${saldoAwal})`);
    const poinDidapat = poinDari(order.subtotal - order.diskon, rupiahPerPoin);
    const saldoSetelahRedeem = saldoAwal - poinRedeem;
    const saldoAkhir = saldoSetelahRedeem + poinDidapat;

    tx.set(counterRef, { n }, { merge: true });
    tx.set(
      custRef!,
      {
        wa: order.wa,
        nama: order.nama,
        poin: saldoAkhir,
        kunjungan: increment(1),
        terakhirDatang: now,
        ...(kSnapAda ? {} : { createdAt: now }),
      },
      { merge: true },
    );

    const tulisMutasi = (data: Record<string, unknown>) => {
      const top = doc(collection(db, "mutasi_poin"));
      tx.set(top, data);
      tx.set(doc(db, "customers", order.wa, "mutasi", top.id), data);
    };
    const dasar = { wa: order.wa, nama: order.nama, nota, orderId: order.id, createdAt: now };
    if (order.redeem) {
      tulisMutasi({
        ...dasar, tipe: "redeem", poin: -poinRedeem, saldo: saldoSetelahRedeem,
        buktiRedeem, keterangan: `Tukar poin: ${order.redeem.nama}`,
      });
    }
    if (poinDidapat > 0) {
      tulisMutasi({
        ...dasar, tipe: "tambah", poin: poinDidapat, saldo: saldoAkhir,
        keterangan: order.items.map((i) => i.nama).join(", "),
      });
    }

    if (voucherRef && vSnap?.exists()) {
      tx.update(voucherRef, { terpakai: increment(1) });
      // catatan per nomor WA: dasar batas "maks per customer"
      tx.set(pemakaiRef!, { n: increment(1), nama: order.nama, terakhir: now }, { merge: true });
    }

    tx.update(orderRef, {
      status: "lunas",
      customerBaru: !kSnapAda,
      nota,
      poinDidapat,
      saldoPoin: saldoAkhir,
      fotoUrls,
      buktiRedeem: order.redeem ? buktiRedeem : "",
      kasirUid,
      kasirNama,
      paidAt: serverTimestamp(),
    });
    return { nota, poinDidapat, saldoAkhir };
  });
}

/** Semua pesanan yang memakai kode voucher ini (untuk laporan efektivitas) */
export async function ambilPemakaianVoucher(kode: string): Promise<Order[]> {
  const s = await getDocs(query(collection(db, "orders"), where("voucherKode", "==", kode)));
  return s.docs
    .map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id }))
    .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
}

export async function batalkanOrder(id: string, alasan: string, kasirNama: string) {
  await updateDoc(doc(db, "orders", id), { status: "batal", alasanBatal: alasan, kasirNama });
}
