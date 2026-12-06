import { blobKeDataUrl, kompresFoto } from "./image";

/** Gambar layanan, promo, QRIS: dikompres lalu disimpan sebagai teks di Firestore (tanpa Firebase Storage) */
export async function uploadPublik(folder: string, file: File, kompres = true) {
  const qris = folder === "qris";
  const blob = await kompresFoto(file, qris ? 1000 : 640, qris ? 0.9 : 0.7);
  if (blob.size > 700 * 1024) throw new Error("Gambar terlalu besar, pakai gambar lain");
  return blobKeDataUrl(blob);
}
