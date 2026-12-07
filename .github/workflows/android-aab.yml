"use client";
import { useEffect, useState } from "react";
import { deleteApp, initializeApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { Gift, Plus, Trash2 } from "lucide-react";
import { auth, db, firebaseConfig } from "@/lib/firebase";
import { ambilSettings } from "@/lib/data";
import { angka, rupiah } from "@/lib/format";
import { uploadPublik } from "@/lib/upload";
import { cekPin, pinValid, simpanPin } from "@/lib/pin";
import type { Hadiah, Settings, Staff } from "@/lib/types";
import { AdminPage } from "@/components/admin";
import { MintaPin } from "@/components/MintaPin";
import { Badge, Button, Card, Field, Input, Segmented, Select, Sheet, Spinner } from "@/components/ui";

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
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/qris-demo.svg" alt="QRIS demo" className="h-28 rounded-lg bg-white object-contain" />
            )}
            <span className="text-sm text-ink-2">
              {upload ? "Mengunggah..." : s.qrisUrl ? "Ganti gambar QRIS" : "Unggah gambar QRIS asli"}
              {!s.qrisUrl && !upload && <span className="mt-1 block text-[13px] text-neg">Sekarang customer melihat QRIS demo</span>}
            </span>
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

      <div className="space-y-6">
        <DaftarStaf />
        <GantiPin />
      </div>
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

type Baris = Staff & { uid: string };

function DaftarStaf() {
  const [list, setList] = useState<Baris[] | null>(null);
  const [undangan, setUndangan] = useState<{ email: string; nama: string; role: Staff["role"] }[]>([]);
  const [tambah, setTambah] = useState(false);
  const [hapus, setHapus] = useState<{ uid?: string; email: string; nama: string } | null>(null);
  const muat = async () => {
    const [s, u] = await Promise.all([getDocs(collection(db, "staff")), getDocs(collection(db, "undangan"))]);
    const staf = s.docs.map((d) => ({ ...(d.data() as Staff), uid: d.id }));
    const aktif = new Set(staf.map((x) => x.email?.toLowerCase()));
    setList(staf);
    setUndangan(
      u.docs
        .map((d) => ({ ...(d.data() as { nama: string; role: Staff["role"] }), email: d.id }))
        .filter((x) => !aktif.has(x.email)),
    );
  };
  useEffect(() => { muat(); }, []);

  const jumlahAdmin = (list ?? []).filter((x) => x.role === "admin").length;

  return (
    <Card className="h-fit p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium">Staf</p>
          <p className="text-[13px] text-ink-3">Tambah dan hapus staf memakai PIN admin</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setTambah(true)}><Plus size={16} strokeWidth={1.5} /> Staf</Button>
      </div>
      {!list ? <Spinner /> : (
        <ul className="mt-4 divide-y divide-line">
          {list.map((s) => {
            const diri = s.uid === auth.currentUser?.uid;
            const terakhir = s.role === "admin" && jumlahAdmin <= 1;
            return (
              <BarisStaf key={s.uid} nama={s.nama} email={s.email} role={s.role}
                catatan={diri ? "Anda" : undefined}
                onHapus={diri || terakhir ? undefined : () => setHapus({ uid: s.uid, email: s.email ?? "", nama: s.nama })} />
            );
          })}
          {undangan.map((u) => (
            <BarisStaf key={u.email} nama={u.nama} email={u.email} role={u.role} catatan="menunggu login Google pertama"
              onHapus={() => setHapus({ email: u.email, nama: u.nama })} />
          ))}
        </ul>
      )}
      {tambah && <FormStaf onClose={() => setTambah(false)} onSaved={() => { setTambah(false); muat(); }} />}
      <MintaPin
        open={!!hapus}
        judul={`Hapus ${hapus?.nama ?? "staf"}?`}
        tombol="Hapus staf"
        onClose={() => setHapus(null)}
        onSukses={async () => {
          if (!hapus) return;
          if (hapus.uid) await deleteDoc(doc(db, "staff", hapus.uid));
          if (hapus.email) await deleteDoc(doc(db, "undangan", hapus.email.toLowerCase())).catch(() => {});
          setHapus(null);
          muat();
        }}
      />
    </Card>
  );
}

function BarisStaf({ nama, email, role, catatan, onHapus }: {
  nama: string; email?: string; role: Staff["role"]; catatan?: string; onHapus?: () => void;
}) {
  return (
    <li className="flex items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{nama}</p>
        <p className="truncate text-[13px] text-ink-3">{email}{catatan && ` · ${catatan}`}</p>
      </div>
      <Badge tone={role === "admin" ? "brass" : "neutral"}>{role}</Badge>
      {onHapus ? (
        <button onClick={onHapus} aria-label="Hapus staf" className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised">
          <Trash2 size={16} strokeWidth={1.5} />
        </button>
      ) : <span className="size-8" />}
    </li>
  );
}

function FormStaf({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ nama: "", email: "", pw: "", role: "kasir" as Staff["role"] });
  const [mode, setMode] = useState<"sandi" | "google">("sandi");
  const [pin, setPin] = useState(false);

  const email = f.email.trim().toLowerCase();

  const undang = async () => {
    await setDoc(doc(db, "undangan", email), { nama: f.nama.trim(), role: f.role });
    onSaved();
  };

  // Pakai app Firebase kedua supaya admin tidak ikut ter-logout saat membuat akun baru
  const buatAkun = async () => {
    const app2 = initializeApp(firebaseConfig, `staf-${Date.now()}`);
    try {
      const auth2 = getAuth(app2);
      let uid: string;
      try {
        uid = (await createUserWithEmailAndPassword(auth2, email, f.pw)).user.uid;
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code === "auth/email-already-in-use") {
          // akun lama (pernah dihapus dari daftar staf): aktifkan lagi bila sandinya sama
          try {
            uid = (await signInWithEmailAndPassword(auth2, email, f.pw)).user.uid;
          } catch {
            throw new Error("Email ini pernah dipakai dengan sandi lain. Pakai email lain atau sandi yang dulu");
          }
        } else if (code === "auth/weak-password") {
          throw new Error("Kata sandi minimal 6 karakter");
        } else {
          throw new Error("Gagal membuat akun");
        }
      }
      await setDoc(doc(db, "staff", uid), { nama: f.nama.trim(), email, role: f.role });
      await signOut(auth2);
      onSaved();
    } finally {
      deleteApp(app2).catch(() => {});
    }
  };

  return (
    <>
      <Sheet open={!pin} onClose={onClose} title="Staf baru">
        <div className="space-y-4">
          <Segmented value={mode} onChange={setMode} options={[{ value: "sandi", label: "Email & sandi" }, { value: "google", label: "Akun Google" }]} />
          <Field label="Nama"><Input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} /></Field>
          <Field label={mode === "google" ? "Email Gmail" : "Email"} hint={mode === "google" ? "Staf masuk dengan tombol Lanjutkan dengan Google memakai email ini (hanya di website)" : "Email apa saja, tidak harus aktif. Dipakai untuk login di website dan aplikasi Android"}>
            <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          {mode === "sandi" && (
            <Field label="Kata sandi" hint="Minimal 6 karakter"><Input type="text" value={f.pw} onChange={(e) => setF({ ...f, pw: e.target.value })} /></Field>
          )}
          <Field label="Peran">
            <Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Staff["role"] })}>
              <option value="kasir">Kasir — antrean, foto, galeri</option>
              <option value="admin">Admin — semua menu & laporan</option>
            </Select>
          </Field>
          <Button className="w-full" disabled={!f.nama.trim() || !f.email.includes("@") || (mode === "sandi" && f.pw.length < 6)} onClick={() => setPin(true)}>
            Lanjut, masukkan PIN
          </Button>
        </div>
      </Sheet>
      <MintaPin open={pin} judul="Tambah staf" tombol="Tambah staf" onClose={() => setPin(false)} onSukses={mode === "google" ? undang : buatAkun} />
    </>
  );
}

function GantiPin() {
  const [buka, setBuka] = useState(false);
  const [lama, setLama] = useState("");
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  const [proses, setProses] = useState(false);
  const angkaSaja = (v: string) => v.replace(/\D/g, "").slice(0, 6);

  const kirim = async () => {
    setErr(""); setProses(true);
    try {
      if (!pinValid(baru)) throw new Error("PIN baru harus 6 digit angka");
      if (baru !== ulang) throw new Error("PIN baru dan ulangi PIN tidak sama");
      if (!(await cekPin(lama))) throw new Error("PIN lama salah");
      await simpanPin(baru);
      setLama(""); setBaru(""); setUlang(""); setBuka(false); setOk(true);
    } catch (e) {
      setErr((e as Error).message || "Gagal menyimpan PIN");
    } finally {
      setProses(false);
    }
  };

  return (
    <Card className="h-fit p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-medium">PIN admin</p>
          <p className="text-[13px] text-ink-3">6 digit, untuk tambah dan hapus staf</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => { setBuka(!buka); setOk(false); }}>Ganti PIN</Button>
      </div>
      {ok && <p className="mt-3 text-sm text-pos">PIN berhasil diganti</p>}
      {buka && (
        <div className="mt-4 space-y-3">
          <Field label="PIN lama"><Input type="password" inputMode="numeric" value={lama} onChange={(e) => setLama(angkaSaja(e.target.value))} className="tnum tracking-[0.4em]" /></Field>
          <Field label="PIN baru"><Input type="password" inputMode="numeric" value={baru} onChange={(e) => setBaru(angkaSaja(e.target.value))} className="tnum tracking-[0.4em]" /></Field>
          <Field label="Ulangi PIN baru"><Input type="password" inputMode="numeric" value={ulang} onChange={(e) => setUlang(angkaSaja(e.target.value))} className="tnum tracking-[0.4em]" /></Field>
          {err && <p className="text-[13px] text-neg">{err}</p>}
          <Button loading={proses} disabled={!pinValid(lama) || !pinValid(baru) || !pinValid(ulang)} onClick={kirim}>Simpan PIN</Button>
        </div>
      )}
    </Card>
  );
}
