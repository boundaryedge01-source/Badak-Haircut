/*
  Notifikasi transaksi: suara + getar + notifikasi sistem.
  Di aplikasi Android memakai plugin LocalNotifications, di browser memakai Notification API.
  Catatan: berfungsi selama aplikasi/halaman masih terbuka (termasuk saat layar HP mati sebentar).
*/
type LN = {
  requestPermissions(): Promise<{ display: string }>;
  checkPermissions(): Promise<{ display: string }>;
  schedule(o: { notifications: { id: number; title: string; body: string; smallIcon?: string }[] }): Promise<unknown>;
};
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

export function beritahuNotif(jenis: "order" | "sukses", judul: string, isi: string) {
  suara(jenis);
  try { navigator.vibrate?.(jenis === "order" ? [200, 100, 200, 100, 300] : [80, 60, 80]); } catch {}
  try {
    const p = ln();
    if (p) {
      p.schedule({ notifications: [{ id: Math.floor(Date.now() % 2147483000), title: judul, body: isi }] }).catch(() => {});
    } else if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      new Notification(judul, { body: isi, icon: "/icon-192.png" });
    }
  } catch {}
}
