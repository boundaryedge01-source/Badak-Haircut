import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "./firebase";
import { kompresFoto } from "./image";

/** Upload gambar publik (layanan, promo, QRIS) ke folder `publik/` */
export async function uploadPublik(folder: string, file: File, kompres = true) {
  const blob = kompres ? await kompresFoto(file, 1600, 0.85) : file;
  const ext = kompres ? "jpg" : file.name.split(".").pop() || "png";
  const r = ref(storage, `publik/${folder}/${Date.now()}.${ext}`);
  await uploadBytes(r, blob, { contentType: kompres ? "image/jpeg" : file.type });
  return getDownloadURL(r);
}
