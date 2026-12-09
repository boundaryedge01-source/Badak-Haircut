"use client";
import { useEffect, useMemo, useState } from "react";
import { collection, deleteDoc, doc, getDocs, setDoc, Timestamp } from "firebase/firestore";
import { BarChart3, Clock, Download, ImagePlus, Pencil, Plus } from "lucide-react";
import { db } from "@/lib/firebase";
import { ambilPemakaianVoucher, teksHappyHour } from "@/lib/data";
import {
  akhirHari, angka, awalHari, isoHari, jam, NAMA_HARI, rupiah, tampilWa, tanggal, unduhCsv, waktuWib,
} from "@/lib/format";
import { uploadPublik } from "@/lib/upload";
import { rapikanVoucher, type Order, type Promo, type Voucher } from "@/lib/types";
import { AdminPage, Stat, Tabel } from "@/components/admin";
import { Badge, Button, Card, cx, Empty, Field, Input, Segmented, Select, Sheet, Spinner } from "@/components/ui";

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

const VOUCHER_BARU: Voucher = {
  kode: "", tipe: "nominal", nilai: 0, minBelanja: 0, kuota: 0, terpakai: 0, maksPerCustomer: 0,
  mulai: null, sampai: null, happyHour: false, jamMulai: "11:00", jamSelesai: "15:00", hari: [], aktif: true,
};

function masaBerlaku(v: Voucher) {
  if (!v.mulai && !v.sampai) return "Tanpa batas";
  if (v.mulai && v.sampai) return `${tanggal(v.mulai)} – ${tanggal(v.sampai)}`;
  return v.mulai ? `Mulai ${tanggal(v.mulai)}` : `s/d ${tanggal(v.sampai)}`;
}

function statusVoucher(v: Voucher) {
  const now = Date.now();
  if (!v.aktif) return <Badge>Nonaktif</Badge>;
  if (v.sampai && v.sampai.toMillis() < now) return <Badge tone="neg">Kedaluwarsa</Badge>;
  if (v.kuota > 0 && v.terpakai >= v.kuota) return <Badge tone="neg">Kuota habis</Badge>;
  if (v.mulai && v.mulai.toMillis() > now) return <Badge tone="brass">Terjadwal</Badge>;
  return <Badge tone="pos">Aktif</Badge>;
}

function DaftarVoucher() {
  const [list, setList] = useState<Voucher[] | null>(null);
  const [edit, setEdit] = useState<(Voucher & { baru?: boolean }) | null>(null);
  const [laporan, setLaporan] = useState<Voucher | null>(null);
  const muat = () =>
    getDocs(collection(db, "vouchers")).then((s) => setList(s.docs.map((d) => rapikanVoucher(d.data() as Partial<Voucher>))));
  useEffect(() => { muat(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-2">Customer memasukkan kode ini saat pesan untuk potongan harga. Klik Laporan untuk melihat siapa saja yang memakai.</p>
        <Button size="sm" onClick={() => setEdit({ ...VOUCHER_BARU, baru: true })}>
          <Plus size={16} strokeWidth={1.5} /> Voucher
        </Button>
      </div>
      {!list ? <Spinner /> : list.length === 0 ? <Empty title="Belum ada voucher" /> : (
        <Tabel>
          <thead><tr><th>Kode</th><th>Potongan</th><th className="r">Min. transaksi</th><th className="r">Terpakai / kuota</th><th>Masa berlaku</th><th>Jam berlaku</th><th>Status</th><th /></tr></thead>
          <tbody>
            {list.map((v) => (
              <tr key={v.kode}>
                <td className="tnum font-medium">{v.kode}</td>
                <td>{v.tipe === "persen" ? `${v.nilai}%` : rupiah(v.nilai)}</td>
                <td className="r">{rupiah(v.minBelanja)}</td>
                <td className="r">
                  {v.terpakai}{v.kuota > 0 ? ` / ${v.kuota}` : " / ∞"}
                  {v.maksPerCustomer > 0 && <span className="block text-[12px] text-ink-3">maks {v.maksPerCustomer}×/customer</span>}
                </td>
                <td className="whitespace-nowrap text-ink-2">{masaBerlaku(v)}</td>
                <td className="whitespace-nowrap text-ink-2">
                  {v.happyHour ? <span className="flex items-center gap-1"><Clock size={14} strokeWidth={1.5} /> {teksHappyHour(v)}</span> : "Sepanjang hari"}
                </td>
                <td>{statusVoucher(v)}</td>
                <td className="r">
                  <div className="flex justify-end gap-1">
                    <button onClick={() => setLaporan(v)} className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] text-ink-2 hover:bg-raised">
                      <BarChart3 size={16} strokeWidth={1.5} /> Laporan
                    </button>
                    <button onClick={() => setEdit(v)} aria-label="Ubah" className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-raised"><Pencil size={16} strokeWidth={1.5} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabel>
      )}
      {edit && <FormVoucher awal={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); muat(); }} />}
      {laporan && <LaporanVoucher voucher={laporan} onClose={() => setLaporan(null)} />}
    </div>
  );
}

function FormVoucher({ awal, onClose, onSaved }: { awal: Voucher & { baru?: boolean }; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState(awal);
  const [mulai, setMulai] = useState(awal.mulai ? isoHari(awal.mulai.toDate()) : "");
  const [sampai, setSampai] = useState(awal.sampai ? isoHari(awal.sampai.toDate()) : "");
  const [simpan, setSimpan] = useState(false);
  const kode = f.kode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const jamSalah = f.happyHour && (!f.jamMulai || !f.jamSelesai || f.jamMulai === f.jamSelesai);
  const tanggalSalah = !!mulai && !!sampai && mulai > sampai;
  const toggleHari = (h: number) =>
    setF((x) => ({ ...x, hari: x.hari.includes(h) ? x.hari.filter((y) => y !== h) : [...x.hari, h].sort() }));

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
        </div>

        <p className="pt-2 text-sm font-medium">Kuota penggunaan</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Kuota total" hint="0 = tanpa batas"><Input type="number" inputMode="numeric" min={0} value={f.kuota} onChange={(e) => setF({ ...f, kuota: Math.max(0, Number(e.target.value)) })} /></Field>
          <Field label="Maks per customer" hint="Per nomor WA, 0 = bebas"><Input type="number" inputMode="numeric" min={0} value={f.maksPerCustomer} onChange={(e) => setF({ ...f, maksPerCustomer: Math.max(0, Number(e.target.value)) })} /></Field>
        </div>
        {!awal.baru && <p className="text-[13px] text-ink-3">Sudah terpakai {f.terpakai}×.</p>}

        <p className="pt-2 text-sm font-medium">Masa berlaku</p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Mulai" hint="Kosong = langsung berlaku"><Input type="date" value={mulai} max={sampai || undefined} onChange={(e) => setMulai(e.target.value)} /></Field>
          <Field label="Sampai" hint="Kosong = tanpa batas" error={tanggalSalah ? "Tanggal sampai sebelum tanggal mulai" : undefined}>
            <Input type="date" value={sampai} min={mulai || undefined} onChange={(e) => setSampai(e.target.value)} />
          </Field>
        </div>

        <div className="rounded-xl border border-line bg-card p-4">
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={f.happyHour} onChange={(e) => setF({ ...f, happyHour: e.target.checked })} className="size-5 shrink-0 accent-[#231912]" />
            <span>
              <span className="font-medium">Happy hour</span>
              <span className="block text-[13px] text-ink-3">Kode hanya terbaca di jam tertentu (WIB). Di luar jam itu voucher ditolak dan tidak memotong harga.</span>
            </span>
          </label>
          {f.happyHour && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Dari jam"><Input type="time" value={f.jamMulai} onChange={(e) => setF({ ...f, jamMulai: e.target.value })} /></Field>
                <Field label="Sampai jam" error={jamSalah ? "Jam belum benar" : undefined}><Input type="time" value={f.jamSelesai} onChange={(e) => setF({ ...f, jamSelesai: e.target.value })} /></Field>
              </div>
              <div>
                <p className="mb-2 text-[13px] text-ink-2">Hari berlaku <span className="text-ink-3">· kosong = setiap hari</span></p>
                <div className="flex flex-wrap gap-1.5">
                  {NAMA_HARI.map((n, i) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => toggleHari(i)}
                      className={cx("h-9 w-12 rounded-lg border text-sm", f.hari.includes(i) ? "border-espresso bg-espresso text-cream" : "border-line text-ink-2 hover:bg-raised")}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-[13px] text-ink-3">Contoh 11:00 – 15:00: berlaku pukul 11:00 sampai 14:59. Saat kasir klik Sukses, voucher dicek ulang memakai jam pesanan dibuat menurut server.</p>
            </div>
          )}
        </div>

        <label className="flex items-center gap-3 text-sm">
          <input type="checkbox" checked={f.aktif} onChange={(e) => setF({ ...f, aktif: e.target.checked })} className="size-5 accent-[#231912]" /> Aktif
        </label>
        <div className="flex gap-2 pt-2">
          {!awal.baru && <Button variant="danger" onClick={async () => { if (confirm("Hapus voucher?")) { await deleteDoc(doc(db, "vouchers", awal.kode)); onSaved(); } }}>Hapus</Button>}
          <Button className="flex-1" loading={simpan} disabled={!kode || f.nilai <= 0 || (f.tipe === "persen" && f.nilai > 100) || jamSalah || tanggalSalah} onClick={async () => {
            setSimpan(true);
            const { baru: _, ...data } = f as Voucher & { baru?: boolean };
            await setDoc(doc(db, "vouchers", kode), {
              ...data,
              kode,
              mulai: mulai ? Timestamp.fromDate(awalHari(mulai)) : null,
              sampai: sampai ? Timestamp.fromDate(akhirHari(sampai)) : null,
            });
            onSaved();
          }}>Simpan</Button>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Laporan pemakaian voucher (tanpa nominal) ---------- */

function LaporanVoucher({ voucher, onClose }: { voucher: Voucher; onClose: () => void }) {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    ambilPemakaianVoucher(voucher.kode).then(setOrders).catch(() => setErr("Gagal memuat laporan, coba lagi"));
  }, [voucher.kode]);

  const data = useMemo(() => {
    if (!orders) return null;
    const lunas = orders.filter((o) => o.status === "lunas");
    const batal = orders.filter((o) => o.status === "batal").length;
    const menunggu = orders.filter((o) => o.status === "menunggu").length;
    const unik = new Set(lunas.map((o) => o.wa)).size;
    const baru = lunas.filter((o) => o.customerBaru === true).length;
    const perJam = new Map<number, number>();
    lunas.forEach((o) => { const j = waktuWib(o.createdAt.toDate()).jam; perJam.set(j, (perJam.get(j) ?? 0) + 1); });
    const puncak = [...perJam.entries()].sort((a, b) => b[1] - a[1])[0];
    return { lunas, batal, menunggu, unik, baru, puncak };
  }, [orders]);

  const unduh = () => {
    if (!data) return;
    unduhCsv(`pemakaian-voucher-${voucher.kode}.csv`, [
      ["No", "Tanggal", "Jam datang", "Jam bayar", "No. transaksi", "Nama customer", "Nomor WA", "Meja", "Sales", "Kasir", "Customer"],
      ...data.lunas.map((o, i) => [
        i + 1, tanggal(o.createdAt), jam(o.createdAt), jam(o.paidAt), o.nota ?? "", o.nama, tampilWa(o.wa),
        o.meja, o.salesNama, o.kasirNama ?? "", o.customerBaru === undefined ? "-" : o.customerBaru ? "Baru" : "Lama",
      ]),
    ]);
  };

  return (
    <Sheet open onClose={onClose} title={`Pemakaian voucher ${voucher.kode}`} wide>
      <p className="text-[13px] text-ink-3">
        {voucher.tipe === "persen" ? `Potongan ${voucher.nilai}%` : `Potongan ${rupiah(voucher.nilai)}`} · {masaBerlaku(voucher)}
        {voucher.happyHour && ` · Happy hour ${teksHappyHour(voucher)}`}
        {voucher.kuota > 0 && ` · Kuota ${voucher.terpakai}/${voucher.kuota}`}
      </p>
      {err ? <p className="mt-4 text-sm text-neg">{err}</p> : !data ? <Spinner /> : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Dipakai (lunas)" value={angka(data.lunas.length)} sub={data.batal || data.menunggu ? `${data.batal} batal · ${data.menunggu} menunggu` : undefined} />
            <Stat label="Customer unik" value={angka(data.unik)} />
            <Stat label="Customer baru" value={angka(data.baru)} sub={data.lunas.length ? `${Math.round((data.baru / data.lunas.length) * 100)}% dari pemakaian` : undefined} />
            <Stat label="Jam terpadat" value={data.puncak ? `${String(data.puncak[0]).padStart(2, "0")}:00` : "-"} sub={data.puncak ? `${data.puncak[1]} kedatangan` : undefined} />
          </div>
          <p className="text-[13px] text-ink-3">
            Customer baru = kunjungan pertama nomor WA itu. Banyak customer baru berarti voucher berhasil menarik pelanggan baru; banyak customer lama berarti voucher lebih banyak dipakai pelanggan tetap. Status baru/lama tercatat untuk transaksi setelah revisi ini dipasang.
          </p>
          <div className="flex justify-end">
            <Button variant="secondary" size="sm" onClick={unduh} disabled={!data.lunas.length}><Download size={16} strokeWidth={1.5} /> Unduh CSV</Button>
          </div>
          {data.lunas.length === 0 ? <Empty title="Belum ada yang memakai voucher ini" /> : (
            <Tabel>
              <thead><tr><th>#</th><th>Tanggal</th><th>Jam datang</th><th>No. transaksi</th><th>Nama customer</th><th>Nomor WA</th><th>Meja · Sales</th><th>Kasir</th><th>Customer</th></tr></thead>
              <tbody>
                {data.lunas.map((o, i) => (
                  <tr key={o.id}>
                    <td className="tnum text-ink-3">{i + 1}</td>
                    <td className="whitespace-nowrap">{tanggal(o.createdAt)}</td>
                    <td className="tnum">{jam(o.createdAt)}</td>
                    <td className="tnum whitespace-nowrap">{o.nota}</td>
                    <td>{o.nama}</td>
                    <td className="tnum whitespace-nowrap text-ink-2">{tampilWa(o.wa)}</td>
                    <td className="whitespace-nowrap text-ink-2">{o.meja} · {o.salesNama}</td>
                    <td className="text-ink-2">{o.kasirNama ?? "-"}</td>
                    <td>{o.customerBaru === undefined ? <span className="text-ink-3">-</span> : o.customerBaru ? <Badge tone="pos">Baru</Badge> : <Badge>Lama</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </Tabel>
          )}
        </div>
      )}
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
