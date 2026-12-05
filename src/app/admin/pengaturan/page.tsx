"use client";
import { useEffect, useState } from "react";
import { deleteApp, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, signOut } from "firebase/auth";
import { collection, deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { Gift, ImagePlus, Plus, Trash2 } from "lucide-react";
import { auth, db, firebaseConfig } from "@/lib/firebase";
import { ambilSettings } from "@/lib/data";
import { angka, rupiah } from "@/lib/format";
import { uploadPublik } from "@/lib/upload";
import type { Hadiah, Settings, Staff } from "@/lib/types";
import { AdminPage } from "@/components/admin";
import { Badge, Button, Card, Field, Input, Select, Sheet, Spinner } from "@/components/ui";

export default function Pengaturan() {
  return <AdminPage title="Pengaturan"><Isi /></AdminPage>;
}

function Isi() {
  const [s, setS] = useState<Settings | null>(null);
  const [simpan, setSimpan] = useState(false);
  const [tersimpan, setTersimpan] = useState(false);
  const [upload, setUpload] = useState(false);
  useEffect(() => { ambilSettings().then(setS); }, []);
  if (!s) return <Spinner />;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS({ ...s, [k]: v }); setTersimpan(false); };
  const kirim = async () => {
    setSimpan(true);
    await setDoc(doc(db, "settings", "main"), s);
    setSimpan(false);
    setTersimpan(true);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Card className="p-5">
          <p className="font-medium">QRIS pembayaran</p>
          <p className="mt-1 text-sm text-ink-3">Gambar QRIS statis BNI yang muncul di HP customer.</p>
          <label className="mt-4 flex cursor-pointer items-center gap-4 rounded-xl border border-dashed border-ink/20 p-3 hover:bg-raised/40">
            {s.qrisUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.qrisUrl} alt="QRIS" className="size-28 rounded-lg bg-white object-contain" />
            ) : (
              <span className="grid size-28 place-items-center rounded-lg bg-raised text-ink-3"><ImagePlus size={22} strokeWidth={1.5} /></span>
            )}
            <span className="text-sm text-ink-2">{upload ? "Mengunggah..." : s.qrisUrl ? "Ganti gambar QRIS" : "Unggah gambar QRIS"}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return;
              setUpload(true);
              try { set("qrisUrl", await uploadPublik("qris", f, false)); } finally { setUpload(false); }
            }} />
          </label>
          <label className="mt-4 flex items-start gap-3 text-sm">
            <input type="checkbox" checked={s.kodeUnik} onChange={(e) => set("kodeUnik", e.target.checked)} className="mt-0.5 size-5 accent-[#231912]" />
            <span>
              Potongan kode unik Rp1–99
              <span className="block text-[13px] text-ink-3">Nominal tiap pesanan jadi berbeda, jadi notifikasi BNI mudah dicocokkan dengan pesanan yang benar.</span>
            </span>
          </label>
        </Card>

        <Card className="p-5">
          <p className="font-medium">Toko & poin</p>
          <div className="mt-4 space-y-4">
            <Field label="Nama toko"><Input value={s.namaToko} onChange={(e) => set("namaToko", e.target.value)} /></Field>
            <Field label="Alamat"><Input value={s.alamat} onChange={(e) => set("alamat", e.target.value)} /></Field>
            <Field label="Nominal per 1 poin (Rp)" hint={s.rupiahPerPoin > 0 ? `Transaksi ${rupiah(85000)} mendapat ${angka(Math.floor(85000 / s.rupiahPerPoin))} poin` : "Isi 0 untuk mematikan poin"}>
              <Input type="number" inputMode="numeric" value={s.rupiahPerPoin} onChange={(e) => set("rupiahPerPoin", Number(e.target.value))} />
            </Field>
          </div>
        </Card>

        <Hadiahs list={s.hadiah} onChange={(h) => set("hadiah", h)} />

        <div className="flex items-center gap-3">
          <Button loading={simpan} disabled={upload} onClick={kirim}>Simpan pengaturan</Button>
          {tersimpan && <span className="text-sm text-pos">Tersimpan</span>}
        </div>
      </div>

      <DaftarStaf />
    </div>
  );
}

function Hadiahs({ list, onChange }: { list: Hadiah[]; onChange: (h: Hadiah[]) => void }) {
  const [nama, setNama] = useState("");
  const [poin, setPoin] = useState("");
  return (
    <Card className="p-5">
      <p className="font-medium">Merchandise yang bisa ditukar</p>
      <p className="mt-1 text-sm text-ink-3">Hanya daftar nama dan harga poin, tanpa stok. Kasir mengisi nomor bukti redeem saat menyerahkan barang.</p>
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
        {list.length === 0 && <li className="px-4 py-3 text-sm text-ink-3">Belum ada merchandise</li>}
        {[...list].sort((a, b) => a.poin - b.poin).map((h) => (
          <li key={h.id} className="flex items-center gap-3 px-4 py-2.5">
            <Gift size={16} strokeWidth={1.5} className="text-ink-3" />
            <span className="flex-1 text-sm">{h.nama}</span>
            <span className="tnum text-sm text-ink-2">{angka(h.poin)} poin</span>
            <button onClick={() => onChange(list.filter((x) => x.id !== h.id))} aria-label="Hapus" className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised">
              <Trash2 size={16} strokeWidth={1.5} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Pomade Badak 80g" />
        <Input value={poin} onChange={(e) => setPoin(e.target.value)} placeholder="Poin" type="number" inputMode="numeric" className="w-24" />
        <Button variant="secondary" disabled={!nama.trim() || Number(poin) <= 0} onClick={() => {
          onChange([...list, { id: Date.now().toString(36), nama: nama.trim(), poin: Number(poin) }]);
          setNama(""); setPoin("");
        }}><Plus size={16} strokeWidth={1.5} /></Button>
      </div>
      <p className="mt-2 text-[12px] text-ink-3">Jangan lupa tekan Simpan pengaturan.</p>
    </Card>
  );
}

function DaftarStaf() {
  const [list, setList] = useState<(Staff & { uid: string })[] | null>(null);
  const [tambah, setTambah] = useState(false);
  const muat = () => getDocs(collection(db, "staff")).then((s) => setList(s.docs.map((d) => ({ ...(d.data() as Staff), uid: d.id }))));
  useEffect(() => { muat(); }, []);

  return (
    <Card className="h-fit p-5">
      <div className="flex items-center justify-between">
        <p className="font-medium">Akun staf</p>
        <Button size="sm" variant="secondary" onClick={() => setTambah(true)}><Plus size={16} strokeWidth={1.5} /> Akun</Button>
      </div>
      {!list ? <Spinner /> : (
        <ul className="mt-4 divide-y divide-line">
          {list.map((s) => (
            <li key={s.uid} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{s.nama}</p>
                <p className="truncate text-[13px] text-ink-3">{s.email}</p>
              </div>
              <Badge tone={s.role === "admin" ? "brass" : "neutral"}>{s.role}</Badge>
              {s.uid !== auth.currentUser?.uid && (
                <button
                  onClick={async () => { if (confirm(`Cabut akses ${s.nama}?`)) { await deleteDoc(doc(db, "staff", s.uid)); muat(); } }}
                  aria-label="Cabut akses"
                  className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised"
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {tambah && <FormStaf onClose={() => setTambah(false)} onSaved={() => { setTambah(false); muat(); }} />}
    </Card>
  );
}

function FormStaf({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ nama: "", email: "", pw: "", role: "kasir" as Staff["role"] });
  const [err, setErr] = useState("");
  const [simpan, setSimpan] = useState(false);

  // Pakai app Firebase kedua supaya admin tidak ikut ter-logout saat membuat akun baru
  const kirim = async () => {
    setErr(""); setSimpan(true);
    const app2 = initializeApp(firebaseConfig, `staf-${Date.now()}`);
    try {
      const auth2 = getAuth(app2);
      const cred = await createUserWithEmailAndPassword(auth2, f.email.trim(), f.pw);
      await setDoc(doc(db, "staff", cred.user.uid), { nama: f.nama.trim(), email: f.email.trim(), role: f.role });
      await signOut(auth2);
      onSaved();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setErr(code === "auth/email-already-in-use" ? "Email sudah terdaftar" : code === "auth/weak-password" ? "Kata sandi minimal 6 karakter" : "Gagal membuat akun");
      setSimpan(false);
    } finally {
      deleteApp(app2).catch(() => {});
    }
  };

  return (
    <Sheet open onClose={onClose} title="Akun staf baru">
      <div className="space-y-4">
        <Field label="Nama"><Input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} /></Field>
        <Field label="Email"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Kata sandi" hint="Minimal 6 karakter"><Input type="text" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} /></Field>
        <Field label="Peran">
          <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Staff["role"] })}>
            <option value="kasir">Kasir — antrean, foto, galeri</option>
            <option value="admin">Admin — semua menu & laporan</option>
          </Select>
        </Field>
        {err && <p className="text-[13px] text-neg">{err}</p>}
        <Button className="w-full" loading={simpan} disabled={!f.nama.trim() || !f.email.trim() || f.pw.length < 6} onClick={kirim}>Buat akun</Button>
      </div>
    </Sheet>
  );
}
