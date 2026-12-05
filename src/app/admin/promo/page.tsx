"use client";
import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, setDoc, Timestamp } from "firebase/firestore";
import { ImagePlus, Pencil, Plus } from "lucide-react";
import { db } from "@/lib/firebase";
import { akhirHari, isoHari, rupiah, tanggal } from "@/lib/format";
import { uploadPublik } from "@/lib/upload";
import type { Promo, Voucher } from "@/lib/types";
import { AdminPage, Tabel } from "@/components/admin";
import { Badge, Button, Card, Empty, Field, Input, Segmented, Select, Sheet, Spinner } from "@/components/ui";

export default function VoucherPromo() {
  const [tab, setTab] = useState<"voucher" | "promo">("voucher");
  return (
    <AdminPage title="Voucher & promo">
      <div className="mb-5">
        <Segmented value={tab} onChange={setTab} options={[{ value: "voucher", label: "Kode voucher" }, { value: "promo", label: "Banner promo" }]} />
      </div>
      {tab === "voucher" ? <DaftarVoucher /> : <DaftarPromo />}
    </AdminPage>
  );
}

/* ---------- Voucher ---------- */

function DaftarVoucher() {
  const [list, setList] = useState<Voucher[] | null>(null);
  const [edit, setEdit] = useState<(Voucher & { baru?: boolean }) | null>(null);
  const muat = () => getDocs(collection(db, "vouchers")).then((s) => setList(s.docs.map((d) => d.data() as Voucher)));
  useEffect(() => { muat(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2">Customer memasukkan kode ini saat pesan untuk potongan harga.</p>
        <Button size="sm" onClick={() => setEdit({ kode: "", tipe: "nominal", nilai: 0, minBelanja: 0, kuota: 0, terpakai: 0, sampai: null, aktif: true, baru: true })}>
          <Plus size={16} strokeWidth={1.5} /> Voucher
        </Button>
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="Belum ada voucher" /> : (
        <Tabel>
          <thead><tr><th>Kode</th><th>Potongan</th><th className="r">Min. transaksi</th><th className="r">Terpakai</th><th>Berlaku sampai</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((v) => (
              <tr key={v.kode}>
                <td className="tnum font-medium">{v.kode}</td>
                <td>{v.tipe === "persen" ? `${v.nilai}%` : rupiah(v.nilai)}</td>
                <td className="r">{rupiah(v.minBelanja)}</td>
                <td className="r">{v.terpakai}{v.kuota > 0 && ` / ${v.kuota}`}</td>
                <td className="text-ink-2">{v.sampai ? tanggal(v.sampai) : "Tanpa batas"}</td>
                <td>{v.aktif ? <Badge tone="pos">Aktif</Badge> : <Badge>Nonaktif</Badge>}</td>
                <td className="r">
                  <button onClick={() => setEdit(v)} aria-label="Ubah" className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised"><Pencil size={16} strokeWidth={1.5} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabel>
      )}
      {edit && <FormVoucher awal={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); muat(); }} />}
    </div>
  );
}

function FormVoucher({ awal, onClose, onSaved }: { awal: Voucher & { baru?: boolean }; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(awal);
  const [sampai, setSampai] = useState(awal.sampai ? isoHari(awal.sampai.toDate()) : "");
  const [simpan, setSimpan] = useState(false);
  const kode = f.kode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  return (
    <Sheet open onClose={onClose} title={awal.baru ? "Voucher baru" : `Ubah ${awal.kode}`}>
      <div className="space-y-4">
        <Field label="Kode" hint="Huruf dan angka, tanpa spasi">
          <Input value={f.kode} disabled={!awal.baru} onChange={(e) => setF({ ...f, kode: e.target.value })} className="tnum uppercase" placeholder="BADAKBARU" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Jenis potongan">
            <Select value={f.tipe} onChange={(e) => setF({ ...f, tipe: e.target.value as Voucher["tipe"] })}>
              <option value="nominal">Nominal (Rp)</option>
              <option value="persen">Persen (%)</option>
            </Select>
          </Field>
          <Field label={f.tipe === "persen" ? "Besar (%)" : "Besar (Rp)"}>
            <Input type="number" inputMode="numeric" value={f.nilai || ""} onChange={(e) => setF({ ...f, nilai: Number(e.target.value) })} />
          </Field>
          <Field label="Min. transaksi (Rp)"><Input type="number" inputMode="numeric" value={f.minBelanja || ""} onChange={(e) => setF({ ...f, minBelanja: Number(e.target.value) })} /></Field>
          <Field label="Kuota" hint="0 = tanpa batas"><Input type="number" inputMode="numeric" value={f.kuota} onChange={(e) => setF({ ...f, kuota: Number(e.target.value) })} /></Field>
        </div>
        <Field label="Berlaku sampai" hint="Kosongkan bila tanpa batas"><Input type="date" value={sampai} onChange={(e) => setSampai(e.target.value)} /></Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} className="size-5 accent-[#231912]" /> Aktif
        </label>
        <div className="flex gap-2 pt-2">
          {!awal.baru && <Button variant="danger" onClick={async () => { if (confirm("Hapus voucher?")) { await deleteDoc(doc(db, "vouchers", awal.kode)); onSaved(); } }}>Hapus</Button>}
          <Button className="flex-1" loading={simpan} disabled={!kode || f.nilai <= 0 || (f.tipe === "persen" && f.nilai > 100)} onClick={async () => {
            setSimpan(true);
            const { baru: _, ...data } = f as Voucher & { baru?: boolean };
            await setDoc(doc(db, "vouchers", kode), { ...data, kode, sampai: sampai ? Timestamp.fromDate(akhirHari(sampai)) : null });
            onSaved();
          }}>Simpan</Button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Promo ---------- */

function DaftarPromo() {
  const [list, setList] = useState<Promo[] | null>(null);
  const [edit, setEdit] = useState<Promo | null>(null);
  const muat = () =>
    getDocs(collection(db, "promos")).then((s) =>
      setList(s.docs.map((d) => ({ ...(d.data() as Omit<Promo, "id">), id: d.id })).sort((a, b) => a.urutan - b.urutan)),
    );
  useEffect(() => { muat(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2">Banner tampil di halaman cek poin dan beranda customer.</p>
        <Button size="sm" onClick={() => setEdit({ id: "", judul: "", deskripsi: "", aktif: true, urutan: (list?.length ?? 0) + 1 })}>
          <Plus size={16} strokeWidth={1.5} /> Promo
        </Button>
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="Belum ada promo" /> : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <Card key={p.id} className="overflow-hidden">
              {p.gambarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.gambarUrl} alt="" className="aspect-[16/9] w-full object-cover" />
              ) : <div className="aspect-[16/9] w-full bg-espresso-2" />}
              <div className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.judul}</p>
                  <p className="mt-0.5 line-clamp-2 text-[13px] text-ink-3">{p.deskripsi}</p>
                  <div className="mt-2">{p.aktif ? <Badge tone="pos">Tayang</Badge> : <Badge>Disembunyikan</Badge>}</div>
                </div>
                <button onClick={() => setEdit(p)} aria-label="Ubah" className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-raised"><Pencil size={16} strokeWidth={1.5} /></button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {edit && <FormPromo awal={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); muat(); }} />}
    </div>
  );
}

function FormPromo({ awal, onClose, onSaved }: { awal: Promo; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(awal);
  const [simpan, setSimpan] = useState(false);
  const [upload, setUpload] = useState(false);
  return (
    <Sheet open onClose={onClose} title={awal.id ? "Ubah promo" : "Promo baru"}>
      <div className="space-y-4">
        <label className="block cursor-pointer overflow-hidden rounded-xl border border-dashed border-ink/20">
          {f.gambarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={f.gambarUrl} alt="" className="aspect-[16/9] w-full object-cover" />
          ) : (
            <div className="flex aspect-[16/9] flex-col items-center justify-center gap-2 bg-raised text-sm text-ink-3">
              <ImagePlus size={20} strokeWidth={1.5} /> {upload ? "Mengunggah..." : "Gambar banner 16:9"}
            </div>
          )}
          <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
            const file = e.target.files?.[0]; if (!file) return;
            setUpload(true);
            try { const u = await uploadPublik("promo", file); setF((x) => ({ ...x, gambarUrl: u })); } finally { setUpload(false); }
          }} />
        </label>
        <Field label="Judul"><Input value={f.judul} onChange={(e) => setF({ ...f, judul: e.target.value })} placeholder="Potong + creambath hemat 20 ribu" /></Field>
        <Field label="Keterangan"><Input value={f.deskripsi} onChange={(e) => setF({ ...f, deskripsi: e.target.value })} placeholder="Setiap Senin–Kamis, pakai kode SENINRAPI" /></Field>
        <Field label="Urutan"><Input type="number" value={f.urutan} onChange={(e) => setF({ ...f, urutan: Number(e.target.value) })} /></Field>
        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} className="size-5 accent-[#231912]" /> Tayangkan
        </label>
        <div className="flex gap-2 pt-2">
          {awal.id && <Button variant="danger" onClick={async () => { if (confirm("Hapus promo?")) { await deleteDoc(doc(db, "promos", awal.id)); onSaved(); } }}>Hapus</Button>}
          <Button className="flex-1" loading={simpan} disabled={!f.judul.trim() || upload} onClick={async () => {
            setSimpan(true);
            const id = f.id || doc(collection(db, "promos")).id;
            const { id: _, ...data } = f;
            await setDoc(doc(db, "promos", id), data);
            onSaved();
          }}>Simpan</Button>
        </div>
      </div>
    </Sheet>
  );
}
