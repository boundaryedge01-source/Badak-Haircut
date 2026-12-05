import type { User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import type { Staff } from "./types";

/**
 * Cari data staf untuk user yang login. Akun Google yang baru pertama masuk
 * diaktifkan dari undangan admin (koleksi `undangan`, ID = email).
 */
export async function ambilStaf(user: User): Promise<Staff | null> {
  const s = await getDoc(doc(db, "staff", user.uid));
  if (s.exists()) return s.data() as Staff;
  const email = user.email?.toLowerCase();
  if (!email) return null;
  try {
    const u = await getDoc(doc(db, "undangan", email));
    if (!u.exists()) return null;
    const inv = u.data() as { nama: string; role: Staff["role"] };
    const staf: Staff = { nama: inv.nama || user.displayName || email, email, role: inv.role };
    await setDoc(doc(db, "staff", user.uid), staf);
    return staf;
  } catch {
    return null;
  }
}
