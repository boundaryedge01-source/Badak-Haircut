"use client";
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, orderBy, query, setDoc } from "firebase/firestore";
import QRCode from "qrcode";
import { Download, ImagePlus, Pencil, Plus, QrCode, Scissors } from "lucide-react";
import { db } from "@/lib/firebase";
import { ambilLayanan } from "@/lib/data";
import { rupiah } from "@/lib/format";
import { uploadPublik } from "@/lib/upload";
import type { Layanan, Sales } from "@/lib/types";
import { AdminPage, Tabel } from "@/components/admin";
import { Badge, Button, Empty, Field, Input, Segmented, Sheet, Spinner } from "@/components/ui";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
const urlMeja = (kode: string) => `${SITE || (typeof window !== "undefined" ? window.location.origin : "")}/pesan/?s=${kode}`;

export default function LayananSales() {
  const [tab, setTab] = useState<"layanan" | "sales">("layanan");
  return (
    <AdminPage title="Layanan & sales">
      <div className="mb-5">
        <Segmented value={tab} onChange={setTab} options={[{ value: "layanan", label: "Layanan" }, { value: "sales", label: "Sales & QR meja" }]} />
      </div>
      {tab === "layanan" ? <DaftarLayanan /> : <DaftarSales />}
    </AdminPage>
  );
}

/* ---------- Layanan ---------- */

const kosongLayanan: Layanan = { id: "", nama: "", kategori: "Potong rambut", harga: 0, komisi: 0, durasi: 30, deskripsi: "", aktif: true, urutan: 10 };

function DaftarLayanan() {
  const [list, setList] = useState<Layanan[] | null>(null);
  const [edit, setEdit] = useState<Layanan | null>(null);
  const muat = () => ambilLayanan(true).then(setList);
  useEffect(() => { muat(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2">Harga dan komisi sales (nominal tetap) per layanan.</p>
        <Button size="sm" onClick={() => setEdit({ ...kosongLayanan, urutan: (list?.length ?? 0) * 10 + 10 })}>
          <Plus size={16} strokeWidth={1.5} /> Layanan
        </Button>
      </div>
      {!list ? <Spinner /> : list.length === 0 ? (
        <Empty icon={<Scissors size={24} strokeWidth={1.5} />} title="Belum ada layanan" text="Tambahkan potong rambut dewasa, anak, keramas, creambath, perming, dan lainnya." />
      ) : (
        <Tabel>
          <thead><tr><th>Layanan</th><th>Kategori</th><th className="r">Harga</th><th className="r">Komisi</th><th className="r">Durasi</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((l) => (
              <tr key={l.id}>
                <td className="font-medium">{l.nama}</td>
                <td className="text-ink-2">{l.kategori}</td>
                <td className="r">{rupiah(l.harga)}</td>
                <td className="r">{rupiah(l.komisi)}</td>
                <td className="r text-ink-2">{l.durasi} mnt</td>
                <td>{l.aktif ? <Badge tone="pos">Aktif</Badge> : <Badge>Nonaktif</Badge>}</td>
                <td className="r">
                  <button onClick={() => setEdit(l)} aria-label="Ubah" className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised">
                    <Pencil size={16} strokeWidth={1.5} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabel>
      )}
      {edit && <FormLayanan awal={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); muat(); }} />}
    </div>
  );
}

function FormLayanan({ awal, onClose, onSaved }: { awal: Layanan; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(awal);
  const [simpan, setSimpan] = useState(false);
  const [upload, setUpload] = useState(false);
  const set = <K extends keyof Layanan>(k: K, v: Layanan[K]) => setF((x) => ({ ...x, [k]: v }));

  const kirim = async () => {
    setSimpan(true);
    const id = f.id || doc(collection(db, "layanan")).id;
    const { id: _, ...data } = f;
    await setDoc(doc(db, "layanan", id), { ...data, nama: f.nama.trim(), kategori: f.kategori.trim() || "Layanan" });
    onSaved();
  };

  return (
    <Sheet open onClose={onClose} title={f.id ? "Ubah layanan" : "Layanan baru"}>
      <div className="space-y-4">
        <Field label="Nama layanan"><Input value={f.nama} onChange={(e) => set("nama", e.target.value)} placeholder="Potong rambut dewasa" /></Field>
        <Field label="Kategori" hint="Layanan dikelompokkan per kategori di layar customer">
          <Input value={f.kategori} onChange={(e) => set("kategori", e.target.value)} list="kategori" />
          <datalist id="kategori"><option value="Potong rambut" /><option value="Perawatan" /><option value="Kimia rambut" /><option value="Tambahan" /></datalist>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Harga (Rp)"><Input type="number" inputMode="numeric" value={f.harga || ""} onChange={(e) => set("harga", Number(e.target.value))} /></Field>
          <Field label="Komisi sales (Rp)"><Input type="number" inputMode="numeric" value={f.komisi || ""} onChange={(e) => set("komisi", Number(e.target.value))} /></Field>
          <Field label="Durasi (menit)"><Input type="number" inputMode="numeric" value={f.durasi || ""} onChange={(e) => set("durasi", Number(e.target.value))} /></Field>
          <Field label="Urutan tampil"><Input type="number" inputMode="numeric" value={f.urutan} onChange={(e) => set("urutan", Number(e.target.value))} /></Field>
        </div>
        <Field label="Keterangan singkat"><Input value={f.deskripsi ?? ""} onChange={(e) => set("deskripsi", e.target.value)} placeholder="Termasuk cuci & styling" /></Field>
        <div>
          <p className="mb-1.5 text-sm font-medium">Foto</p>
          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-ink/20 p-3 text-sm text-ink-2 hover:bg-raised/50">
            {f.fotoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={f.fotoUrl} alt="" className="size-14 rounded-lg object-cover" />
            ) : (
              <span className="grid size-14 place-items-center rounded-lg bg-raised"><ImagePlus size={18} strokeWidth={1.5} /></span>
            )}
            {upload ? "Mengunggah..." : f.fotoUrl ? "Ganti foto" : "Pilih foto (opsional)"}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return;
              setUpload(true);
              try { set("fotoUrl", await uploadPublik("layanan", file)); } finally { setUpload(false); }
            }} />
          </label>
        </div>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.aktif} onChange={(e) => set("aktif", e.target.checked)} className="size-5 accent-[#231912]" />
          Tampilkan di menu customer
        </label>
        <div className="flex gap-2 pt-2">
          {f.id && (
            <Button variant="danger" onClick={async () => { if (confirm(`Hapus ${f.nama}?`)) { await deleteDoc(doc(db, "layanan", f.id)); onSaved(); } }}>Hapus</Button>
          )}
          <Button className="flex-1" loading={simpan} disabled={!f.nama.trim() || f.harga <= 0 || upload} onClick={kirim}>Simpan</Button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Sales & QR ---------- */

function DaftarSales() {
  const [list, setList] = useState<Sales[] | null>(null);
  const [edit, setEdit] = useState<(Sales & { baru?: boolean }) | null>(null);
  const [qr, setQr] = useState<Sales | null>(null);
  const muat = () =>
    getDocs(query(collection(db, "sales"), orderBy("kode"))).then((s) => setList(s.docs.map((d) => d.data() as Sales)));
  useEffect(() => { muat(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2">Setiap QR meja adalah kode sales. Komisi dihitung dari pesanan lewat QR ini.</p>
        <Button size="sm" onClick={() => setEdit({ kode: `S${String((list?.length ?? 0) + 1).padStart(2, "0")}`, nama: "", meja: String((list?.length ?? 0) + 1).padStart(2, "0"), aktif: true, baru: true })}>
          <Plus size={16} strokeWidth={1.5} /> Sales
        </Button>
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="Belum ada sales / meja" /> : (
        <Tabel>
          <thead><tr><th>Kode</th><th>Nama sales</th><th>No meja</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.kode}>
                <td className="tnum font-medium">{s.kode}</td>
                <td>{s.nama}</td>
                <td className="tnum">{s.meja}</td>
                <td>{s.aktif ? <Badge tone="pos">Aktif</Badge> : <Badge>Nonaktif</Badge>}</td>
                <td className="r whitespace-nowrap">
                  <button onClick={() => setQr(s)} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] text-ink-2 hover:bg-raised">
                    <QrCode size={16} strokeWidth={1.5} /> QR
                  </button>
                  <button onClick={() => setEdit(s)} aria-label="Ubah" className="inline-grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised">
                    <Pencil size={16} strokeWidth={1.5} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabel>
      )}
      {edit && <FormSales awal={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); muat(); }} />}
      {qr && <KartuQr s={qr} onClose={() => setQr(null)} />}
    </div>
  );
}

function FormSales({ awal, onClose, onSaved }: { awal: Sales & { baru?: boolean }; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Sales>({ kode: awal.kode, nama: awal.nama, meja: awal.meja, aktif: awal.aktif });
  const [simpan, setSimpan] = useState(false);
  const kode = f.kode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return (
    <Sheet open onClose={onClose} title={awal.baru ? "Sales baru" : "Ubah sales"}>
      <div className="space-y-4">
        <Field label="Kode sales" hint={awal.baru ? "Dipakai di QR, tidak bisa diubah setelah dicetak" : "Kode tidak bisa diubah"}>
          <Input value={f.kode} disabled={!awal.baru} onChange={(e) => setF({ ...f, kode: e.target.value })} className="tnum uppercase" />
        </Field>
        <Field label="Nama sales"><Input value={f.nama} onChange={(e) => setF({ ...f, nama: e.target.value })} placeholder="Rizky" /></Field>
        <Field label="Nomor meja"><Input value={f.meja} onChange={(e) => setF({ ...f, meja: e.target.value })} /></Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} className="size-5 accent-[#231912]" />
          QR aktif
        </label>
        <Button className="w-full" loading={simpan} disabled={!kode || !f.nama.trim()} onClick={async () => {
          setSimpan(true);
          await setDoc(doc(db, "sales", kode), { ...f, kode, nama: f.nama.trim() });
          onSaved();
        }}>Simpan</Button>
      </div>
    </Sheet>
  );
}

function KartuQr({ s, onClose }: { s: Sales; onClose: () => void }) {
  const [png, setPng] = useState("");
  const url = urlMeja(s.kode);

  useEffect(() => {
    // Kartu siap cetak: logo, QR, nomor meja
    (async () => {
      const W = 1000, H = 1400;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const g = c.getContext("2d")!;
      g.fillStyle = "#231912"; g.fillRect(0, 0, W, H);
      const logo = new Image(); logo.src = "/logo.png";
      await new Promise((r) => { logo.onload = r; logo.onerror = r; });
      g.drawImage(logo, W / 2 - 140, 70, 280, 292);
      g.fillStyle = "#fdfbf8";
      const x = 170, y = 420, sz = 660;
      g.beginPath(); g.roundRect(x - 30, y - 30, sz + 60, sz + 60, 36); g.fill();
      const qrUrl = await QRCode.toDataURL(url, { width: sz, margin: 0, color: { dark: "#231912", light: "#fdfbf8" } });
      const qi = new Image(); qi.src = qrUrl;
      await new Promise((r) => (qi.onload = r));
      g.drawImage(qi, x, y, sz, sz);
      g.textAlign = "center";
      g.fillStyle = "#c9a35a";
      g.font = "500 92px 'Fraunces Variable', Georgia, serif";
      g.fillText(`Meja ${s.meja}`, W / 2, 1230);
      g.fillStyle = "rgba(243,234,217,0.7)";
      g.font = "400 38px 'Figtree Variable', sans-serif";
      g.fillText("Scan untuk pesan, bayar & kumpulkan poin", W / 2, 1300);
      g.font = "400 28px 'Figtree Variable', sans-serif";
      g.fillStyle = "rgba(243,234,217,0.4)";
      g.fillText(s.kode, W / 2, 1356);
      setPng(c.toDataURL("image/png"));
    })();
  }, [s, url]);

  return (
    <Sheet open onClose={onClose} title={`QR meja ${s.meja} · ${s.nama}`}>
      {png ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={png} alt="Kartu QR" className="mx-auto w-full max-w-[300px] rounded-xl" />
      ) : <Spinner />}
      <p className="tnum mt-3 break-all text-center text-[12px] text-ink-3">{url}</p>
      <a href={png} download={`QR-Meja-${s.meja}-${s.kode}.png`} className="mt-4 block">
        <Button className="w-full" disabled={!png}><Download size={16} strokeWidth={1.5} /> Unduh untuk dicetak</Button>
      </a>
    </Sheet>
  );
}
