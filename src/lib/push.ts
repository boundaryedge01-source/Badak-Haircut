import { doc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

/*
  Notifikasi dorong (FCM) untuk HP kasir: tetap masuk walau aplikasi ditutup.
  Butuh google-services.json di build APK dan FIREBASE_SERVICE_ACCOUNT di Vercel.
*/
type PN = {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  createChannel(o: { id: string; name: string; description?: string; sound?: string; importance?: number; visibility?: number; vibration?: boolean }): Promise<unknown>;
  register(): Promise<void>;
  addListener(ev: string, fn: (d: { value?: string; error?: string }) => void): Promise<unknown>;
};
const pn = () => (window as unknown as { Capacitor?: { Plugins?: { PushNotifications?: PN } } }).Capacitor?.Plugins?.PushNotifications;

let aktif = false;
let terdaftar = false;
export const pushAktif = () => aktif;

/** Mengembalikan pesan status (dipakai tombol Tes bunyi) */
export async function daftarkanPush(uid: string): Promise<string> {
  if (typeof window === "undefined") return "";
  const p = pn();
  if (!p) return "Notifikasi dorong belum ada di aplikasi ini (pasang APK terbaru dengan google-services.json)";
  try {
    let izin = await p.checkPermissions();
    if (izin.receive !== "granted") izin = await p.requestPermissions();
    if (izin.receive !== "granted") return "Izin notifikasi ditolak";
    await p.createChannel({ id: "transaksi-v1", name: "Transaksi baru", description: "Pesanan masuk ke antrean kasir", sound: "notif_order.wav", importance: 5, visibility: 1, vibration: true });
    if (!terdaftar) {
      terdaftar = true;
      await p.addListener("registration", async (t) => {
        if (!t.value) return;
        await setDoc(doc(db, "perangkat", t.value), { token: t.value, uid, at: Date.now() }).catch(() => {});
        aktif = true;
      });
      await p.addListener("registrationError", () => { aktif = false; });
    }
    await p.register();
    return "Notifikasi dorong aktif";
  } catch (e) {
    return "Gagal mendaftarkan notifikasi dorong: " + ((e as Error).message || "");
  }
}
