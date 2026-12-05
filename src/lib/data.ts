import {
  collection, doc, getDoc, getDocs, increment, orderBy, query, runTransaction,
  serverTimestamp, Timestamp, updateDoc, where,
} from "firebase/firestore";
import { db } from "./firebase";
import { kodeNotaHari } from "./format";
import {
  DEFAULT_SETTINGS, type Layanan, type Order, type OrderItem, type Promo,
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

/** Cek voucher; hasilnya pesan error (string) atau voucher yang valid */
export async function cekVoucher(kodeInput: string, subtotal: number): Promise<Voucher | string> {
  const kode = kodeInput.trim().toUpperCase();
  if (!kode) return "Masukkan kode voucher";
  const s = await getDoc(doc(db, "vouchers", kode));
  if (!s.exists()) return "Kode voucher tidak ditemukan";
  const v = s.data() as Voucher;
  if (!v.aktif) return "Voucher sudah tidak aktif";
  if (v.sampai && v.sampai.toMillis() < Date.now()) return "Voucher sudah lewat masa berlaku";
  if (v.kuota > 0 && v.terpakai >= v.kuota) return "Kuota voucher sudah habis";
  if (subtotal < v.minBelanja) return `Minimal transaksi ${v.minBelanja.toLocaleString("id-ID")} untuk voucher ini`;
  return v;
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
  const orderRef = doc(db, "orders", order.id);
  const counterRef = doc(db, "counters", `nota-${hari}`);
  const custRef = doc(db, "customers", order.wa);
  const voucherRef = order.voucherKode ? doc(db, "vouchers", order.voucherKode) : null;

  return runTransaction(db, async (tx) => {
    const [oSnap, cSnap, kSnap, vSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(counterRef),
      tx.get(custRef),
      voucherRef ? tx.get(voucherRef) : Promise.resolve(null),
    ]);
    if (!oSnap.exists() || oSnap.data().status !== "menunggu")
      throw new Error("Transaksi ini sudah diproses atau dibatalkan");

    const n = (cSnap.exists() ? (cSnap.data().n as number) : 0) + 1;
    const nota = `BDK-${hari}-${String(n).padStart(3, "0")}`;
    const now = Timestamp.now();

    const saldoAwal = kSnap.exists() ? (kSnap.data().poin as number) || 0 : 0;
    const poinRedeem = order.redeem?.poin ?? 0;
    if (poinRedeem > saldoAwal) throw new Error(`Poin pelanggan tidak cukup untuk redeem (saldo ${saldoAwal})`);
    const poinDidapat = poinDari(order.subtotal - order.diskon, rupiahPerPoin);
    const saldoSetelahRedeem = saldoAwal - poinRedeem;
    const saldoAkhir = saldoSetelahRedeem + poinDidapat;

    tx.set(counterRef, { n }, { merge: true });
    tx.set(
      custRef,
      {
        wa: order.wa,
        nama: order.nama,
        poin: saldoAkhir,
        kunjungan: increment(1),
        terakhirDatang: now,
        ...(kSnap.exists() ? {} : { createdAt: now }),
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

    if (voucherRef && vSnap?.exists()) tx.update(voucherRef, { terpakai: increment(1) });

    tx.update(orderRef, {
      status: "lunas",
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

export async function batalkanOrder(id: string, alasan: string, kasirNama: string) {
  await updateDoc(doc(db, "orders", id), { status: "batal", alasanBatal: alasan, kasirNama });
}
