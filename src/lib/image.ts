/** Kecilkan foto dari kamera HP (bisa 5–10 MB) jadi JPEG ±200 KB sebelum upload */
export async function kompresFoto(file: File, sisiMaks = 1280, kualitas = 0.8): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const skala = Math.min(1, sisiMaks / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * skala);
    c.height = Math.round(img.height * skala);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((res, rej) =>
      c.toBlob((b) => (b ? res(b) : rej(new Error("Gagal memproses foto"))), "image/jpeg", kualitas),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
