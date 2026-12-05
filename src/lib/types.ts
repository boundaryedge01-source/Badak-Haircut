import type { Timestamp } from "firebase/firestore";

export type Role = "admin" | "kasir";

export interface Staff {
  nama: string;
  role: Role;
  email?: string;
}

export interface Hadiah {
  id: string;
  nama: string;
  poin: number;
}

export interface Settings {
  namaToko: string;
  alamat: string;
  qrisUrl: string;
  /** 1 poin untuk setiap kelipatan nominal ini */
  rupiahPerPoin: number;
  /** potongan kode unik 1–99 rupiah agar pembayaran mudah dicocokkan */
  kodeUnik: boolean;
  hadiah: Hadiah[];
}

export const DEFAULT_SETTINGS: Settings = {
  namaToko: "Badak Haircut",
  alamat: "",
  qrisUrl: "",
  rupiahPerPoin: 10000,
  kodeUnik: true,
  hadiah: [],
};

export interface Layanan {
  id: string;
  nama: string;
  kategori: string;
  harga: number;
  komisi: number;
  durasi: number;
  deskripsi?: string;
  fotoUrl?: string;
  aktif: boolean;
  urutan: number;
}

export interface Sales {
  kode: string;
  nama: string;
  meja: string;
  aktif: boolean;
}

export interface Voucher {
  kode: string;
  tipe: "nominal" | "persen";
  nilai: number;
  minBelanja: number;
  kuota: number; // 0 = tanpa batas
  terpakai: number;
  sampai: Timestamp | null;
  aktif: boolean;
}

export interface Promo {
  id: string;
  judul: string;
  deskripsi: string;
  gambarUrl?: string;
  aktif: boolean;
  urutan: number;
}

export interface Customer {
  wa: string;
  nama: string;
  poin: number;
  kunjungan: number;
  terakhirDatang?: Timestamp;
  createdAt?: Timestamp;
}

export interface OrderItem {
  id: string;
  nama: string;
  harga: number;
  komisi: number;
  qty: number;
}

export interface RedeemReq {
  hadiahId: string;
  nama: string;
  poin: number;
  disetujuiAt: Timestamp;
}

export type OrderStatus = "menunggu" | "lunas" | "batal";

export interface Order {
  id: string;
  status: OrderStatus;
  wa: string;
  nama: string;
  salesKode: string;
  salesNama: string;
  meja: string;
  items: OrderItem[];
  subtotal: number;
  voucherKode: string | null;
  diskon: number;
  kodeUnik: number;
  total: number;
  redeem: RedeemReq | null;
  buktiRedeem?: string;
  poinDidapat?: number;
  saldoPoin?: number;
  nota?: string;
  fotoUrls?: string[];
  kasirUid?: string;
  kasirNama?: string;
  alasanBatal?: string;
  createdAt: Timestamp;
  paidAt?: Timestamp;
}

export interface MutasiPoin {
  id: string;
  wa: string;
  nama: string;
  tipe: "tambah" | "redeem";
  poin: number;
  saldo: number;
  nota: string;
  orderId: string;
  buktiRedeem?: string;
  keterangan: string;
  createdAt: Timestamp;
}
