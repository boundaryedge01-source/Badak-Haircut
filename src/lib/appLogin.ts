import { GoogleAuthProvider, signInWithCredential, signInWithPopup, signOut, type User } from "firebase/auth";
import { deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./firebase";

/*
  Login Google untuk aplikasi Android. Google menolak login di dalam WebView, jadi:
  1) aplikasi membuat kode acak lalu membuka halaman /login/?app=KODE di browser HP
  2) di browser, pengguna login Google, hasilnya dititipkan sementara di Firestore (authCodes/KODE)
  3) aplikasi menunggu titipan itu, masuk dengan token tersebut, lalu menghapusnya
*/
type Browser = { open(o: { url: string }): Promise<void>; close(): Promise<void> };
const browser = () => (window as unknown as { Capacitor?: { Plugins?: { Browser?: Browser } } }).Capacitor?.Plugins?.Browser;

const acak = () =>
  [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");

export const kodeApp = (v: string | null) => (v && /^[a-f0-9]{32}$/.test(v) ? v : null);

/** Dipanggil di dalam aplikasi */
export function googleDariAplikasi(): Promise<User> {
  const id = acak();
  const url = `${location.origin}/login/?app=${id}`;
  const b = browser();
  if (b) b.open({ url }).catch(() => window.open(url, "_blank"));
  else window.open(url, "_blank");

  return new Promise<User>((resolve, reject) => {
    const batas = setTimeout(() => { unsub(); reject(new Error("waktu-habis")); }, 3 * 60 * 1000);
    const unsub = onSnapshot(
      doc(db, "authCodes", id),
      async (s) => {
        if (!s.exists()) return;
        unsub(); clearTimeout(batas);
        try {
          const { idToken } = s.data() as { idToken: string };
          const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
          deleteDoc(doc(db, "authCodes", id)).catch(() => {});
          try { await b?.close(); } catch {}
          resolve(cred.user);
        } catch (e) { reject(e); }
      },
      (e) => { clearTimeout(batas); reject(e); },
    );
  });
}

/** Dipanggil di browser HP (halaman /login/?app=KODE) */
export async function googleUntukAplikasi(id: string) {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const r = await signInWithPopup(auth, provider);
  const idToken = GoogleAuthProvider.credentialFromResult(r)?.idToken;
  if (!idToken) throw new Error("tanpa-token");
  await setDoc(doc(db, "authCodes", id), { idToken, at: serverTimestamp() });
  await signOut(auth);
}
