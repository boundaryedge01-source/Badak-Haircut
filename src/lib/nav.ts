import {
  BadgePercent, Coins, Images, LayoutDashboard, ListChecks, Receipt, Settings2, Store, Users, Wallet,
} from "lucide-react";
import type { NavItem } from "@/components/StaffShell";

export const kasirNav: NavItem[] = [
  { href: "/kasir/", label: "Antrean", icon: ListChecks },
  { href: "/kasir/riwayat/", label: "Riwayat", icon: Receipt },
  { href: "/kasir/galeri/", label: "Galeri", icon: Images },
];

export const adminNav: NavItem[] = [
  { href: "/admin/", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/admin/penjualan/", label: "Penjualan", icon: Receipt },
  { href: "/admin/komisi/", label: "Komisi", icon: Wallet },
  { href: "/admin/poin/", label: "Poin", icon: Coins },
  { href: "/admin/galeri/", label: "Galeri", icon: Images },
  { href: "/admin/pelanggan/", label: "Pelanggan", icon: Users },
  { href: "/admin/layanan/", label: "Layanan & sales", icon: Store },
  { href: "/admin/promo/", label: "Voucher & promo", icon: BadgePercent },
  { href: "/admin/pengaturan/", label: "Pengaturan", icon: Settings2 },
];
