"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc, writeBatch } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { buatHash, pinValid } from "@/lib/pin";
import { Button, Field, Input, Logo, Spinner } from "@/components/ui";

/** Pengaturan awal: orang pertama yang login Google di sini menjadi admin dan menentukan PIN */
export default function Setup() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [siap, setSiap] = useState(false);
  const [nama, setNama] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [err, setErr] = useState("");
  const [simpan, setSimpan] = useState(false);

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      if (!u) { router.replace("/login/"); return; }
      const s = await getDoc(doc(db, "config", "setup"));
      if (s.exists()) { router.replace("/login/"); return; }
      setUser(u);
      setNama(u.displayName ?? "");
      setSiap(true);
    });
  }, [router]);

  if (!siap || !user) return <Spinner />;

  const kirim = async () => {
    setErr("");
    if (!pinValid(pin)) return setErr("PIN harus 6 digit angka");
    if (pin !== pin2) return setErr("PIN dan ulangi PIN tidak sama");
    setSimpan(true);
    try {
      const { salt, hash } = await buatHash(pin);
      const b = writeBatch(db);
      b.set(doc(db, "staff", user.uid), { nama: nama.trim(), email: user.email!.toLowerCase(), role: "admin" });
      b.set(doc(db, "config", "pin"), { salt, hash });
      b.set(doc(db, "config", "setup"), { selesai: true });
      await b.commit();
      router.replace("/admin/");
    } catch {
      setErr("Gagal menyimpan. Pastikan aturan (rules) Firestore terbaru sudah di-Publish.");
      setSimpan(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-12">
      <div className="mb-8 flex flex-col items-center text-center">
        <Logo size={88} />
        <h1 className="mt-5 font-display text-[28px]">Pengaturan awal</h1>
        <p className="mt-1 text-sm text-ink-2">
          {user.email} akan menjadi admin pertama. Buat PIN 6 digit untuk menambah dan menghapus staf.
        </p>
      </div>
      <div className="space-y-4">
        <Field label="Nama admin"><Input value={nama} onChange={(e) => setNama(e.target.value)} /></Field>
        <Field label="PIN admin (6 digit)">
          <Input type="password" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} className="tnum tracking-[0.4em]" />
        </Field>
        <Field label="Ulangi PIN">
          <Input type="password" inputMode="numeric" maxLength={6} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))} className="tnum tracking-[0.4em]" />
        </Field>
        {err && <p className="text-[13px] text-neg">{err}</p>}
        <Button size="lg" className="w-full" loading={simpan} disabled={!nama.trim() || !pinValid(pin)} onClick={kirim}>
          Jadikan saya admin
        </Button>
        <button onClick={() => signOut(auth).then(() => router.replace("/login/"))} className="w-full text-center text-[13px] text-ink-3 hover:text-ink">
          Bukan saya, ganti akun
        </button>
      </div>
    </main>
  );
}
