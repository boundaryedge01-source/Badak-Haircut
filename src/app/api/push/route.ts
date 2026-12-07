import { NextResponse } from "next/server";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/*
  Server notifikasi HP kasir (jalan di Vercel).
  Dipanggil dari halaman customer sesaat setelah pesanan dibuat: { orderId }.
  Isi notifikasi disusun di sini dari data pesanan yang tersimpan, jadi tidak bisa dipakai mengirim teks bebas.
  Butuh variabel Vercel FIREBASE_SERVICE_ACCOUNT (isi file kunci akun layanan Firebase).
*/
function app() {
  if (getApps().length) return getApps()[0];
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "");
  return initializeApp({ credential: cert(sa) });
}

const rupiah = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");

export async function POST(req: Request) {
  let orderId = "";
  try {
    const b = (await req.json()) as { orderId?: string };
    orderId = String(b.orderId ?? "");
  } catch {}
  if (!/^[A-Za-z0-9]{10,40}$/.test(orderId)) return NextResponse.json({ error: "Permintaan tidak valid" }, { status: 400 });

  let a;
  try { a = app(); } catch { return NextResponse.json({ error: "FIREBASE_SERVICE_ACCOUNT belum diisi di Vercel" }, { status: 500 }); }
  const db = getFirestore(a);

  const ref = db.doc(`orders/${orderId}`);
  // satu pesanan hanya memicu satu kali kirim, dan hanya pesanan baru yang menunggu bayar
  const o = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists) return null;
    const d = s.data()!;
    const umur = Date.now() - ((d.createdAt as Timestamp | undefined)?.toMillis() ?? 0);
    if (d.status !== "menunggu" || d.pushed || umur > 10 * 60 * 1000) return null;
    tx.update(ref, { pushed: true });
    return d;
  });
  if (!o) return NextResponse.json({ sent: 0 });

  const snap = await db.collection("perangkat").get();
  const tokens = snap.docs.map((d) => d.id);
  if (!tokens.length) return NextResponse.json({ sent: 0, info: "tidak ada HP terdaftar" });

  const res = await getMessaging(a).sendEachForMulticast({
    tokens,
    notification: { title: "Transaksi baru", body: `${String(o.nama ?? "Customer").slice(0, 40)} · ${rupiah(Number(o.total) || 0)} · Meja ${o.meja || "-"}` },
    data: { jenis: "order", orderId },
    android: { priority: "high", notification: { channelId: "transaksi-v1", sound: "notif_order", defaultVibrateTimings: true } },
  });
  const mati: string[] = [];
  res.responses.forEach((r, i) => {
    const c = r.error?.code;
    if (c === "messaging/registration-token-not-registered" || c === "messaging/invalid-registration-token") mati.push(tokens[i]);
  });
  await Promise.all(mati.map((t) => db.doc(`perangkat/${t}`).delete().catch(() => {})));
  return NextResponse.json({ sent: res.successCount, gagal: res.failureCount });
}
