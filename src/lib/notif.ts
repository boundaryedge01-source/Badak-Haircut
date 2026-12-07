/*
  Notifikasi transaksi: suara + getar + notifikasi sistem.
  Di aplikasi Android memakai plugin LocalNotifications, di browser memakai Notification API.
  Catatan: berfungsi selama aplikasi/halaman masih terbuka (termasuk saat layar HP mati sebentar).
*/
type LN = {
  requestPermissions(): Promise<{ display: string }>;
  checkPermissions(): Promise<{ display: string }>;
  createChannel(o: { id: string; name: string; description?: string; sound?: string; importance?: number; visibility?: number; vibration?: boolean; lights?: boolean }): Promise<unknown>;
  schedule(o: { notifications: { id: number; title: string; body: string; channelId?: string; smallIcon?: string; iconColor?: string }[] }): Promise<unknown>;
};
const SALURAN = { order: "transaksi-v1", sukses: "sukses-v1" } as const;
let saluranSiap = false;
async function buatSaluran(p: LN) {
  if (saluranSiap) return;
  // importance 5 = muncul melayang di atas layar (heads-up) + bunyi; suara dari res/raw
  await p.createChannel({ id: SALURAN.order, name: "Transaksi baru", description: "Pesanan masuk ke antrean kasir", sound: "notif_order.wav", importance: 5, visibility: 1, vibration: true, lights: true });
  await p.createChannel({ id: SALURAN.sukses, name: "Pembayaran diterima", description: "Konfirmasi pembayaran untuk customer", sound: "notif_sukses.wav", importance: 5, visibility: 1, vibration: true, lights: true });
  saluranSiap = true;
}
const ln = () => (window as unknown as { Capacitor?: { Plugins?: { LocalNotifications?: LN } } }).Capacitor?.Plugins?.LocalNotifications;

const audio: Record<string, HTMLAudioElement> = {};
function suara(nama: "order" | "sukses") {
  try {
    const a = (audio[nama] ??= new Audio(`/notif-${nama}.wav`));
    a.currentTime = 0;
    a.volume = 1;
    a.play().catch(() => {});
  } catch {}
}

/** Panggil sekali saat halaman dibuka: minta izin notifikasi dan buka kunci suara di ketukan pertama */
export function siapkanNotif() {
  if (typeof window === "undefined") return;
  const izin = () => {
    try {
      const p = ln();
      if (p) p.requestPermissions().catch(() => {});
      else if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    } catch {}
  };
  izin();
  const buka = () => {
    window.removeEventListener("pointerdown", buka);
    (["order", "sukses"] as const).forEach((n) => {
      try {
        const a = (audio[n] ??= new Audio(`/notif-${n}.wav`));
        a.muted = true;
        a.play().then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
      } catch {}
    });
    izin();
  };
  window.addEventListener("pointerdown", buka);
}

/** Mengembalikan pesan hasil (dipakai tombol Tes notifikasi) */
export async function beritahuNotif(jenis: "order" | "sukses", judul: string, isi: string): Promise<string> {
  suara(jenis);
  try { navigator.vibrate?.(jenis === "order" ? [200, 100, 200, 100, 300] : [80, 60, 80]); } catch {}
  try {
    const p = ln();
    if (p) {
      const izin = await p.checkPermissions().catch(() => ({ display: "prompt" }));
      if (izin.display !== "granted") {
        const baru = await p.requestPermissions();
        if (baru.display !== "granted") return "Izin notifikasi ditolak. Nyalakan di Pengaturan HP → Aplikasi → Badak Haircut → Notifikasi";
      }
      await buatSaluran(p);
      await p.schedule({ notifications: [{ id: Math.floor(Date.now() % 2147483000), title: judul, body: isi, channelId: SALURAN[jenis], smallIcon: "ic_stat_badak", iconColor: "#d1ad66" }] });
      return "Notifikasi terkirim";
    }
    if (typeof Notification !== "undefined") {
      if (Notification.permission === "default") await Notification.requestPermission();
      if (Notification.permission === "granted") {
        new Notification(judul, { body: isi, icon: "/icon-192.png" });
        return "Notifikasi terkirim";
      }
      return "Izin notifikasi browser belum diberikan";
    }
    return "Notifikasi tidak didukung di sini. Pasang APK terbaru";
  } catch (e) {
    return "Gagal: " + ((e as Error).message || "tidak diketahui");
  }
}
