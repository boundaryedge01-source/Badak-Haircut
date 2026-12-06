import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export const pinValid = (p: string) => /^\d{6}$/.test(p);

/** PIN tidak disimpan polos, hanya hash-nya (config/pin) */
export async function buatHash(pin: string) {
  const salt = crypto.randomUUID();
  return { salt, hash: await sha(salt + pin) };
}

export async function cekPin(pin: string) {
  const s = await getDoc(doc(db, "config", "pin"));
  if (!s.exists()) return false;
  const { salt, hash } = s.data() as { salt: string; hash: string };
  return (await sha(salt + pin)) === hash;
}

export async function simpanPin(pin: string) {
  await setDoc(doc(db, "config", "pin"), await buatHash(pin));
}
