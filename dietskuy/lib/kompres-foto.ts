/**
 * Pengecil foto di sisi browser, sebelum dikirim ke server.
 * Sisi terpanjang maksimal 1024 px, format JPEG, ukuran akhir di bawah ~150 KB.
 * Tidak ada unggahan di sini — hasilnya cuma data URL di memori.
 */

const SISI_MAKS = 1024;
const BATAS_BYTE = 150 * 1024;
const KUALITAS_AWAL = 0.82;
const KUALITAS_MIN = 0.5;
const PUTARAN_MAKS = 10;

type Sumber = ImageBitmap | HTMLImageElement;

async function bukaGambar(file: File): Promise<Sumber> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // lanjut ke cara lama di bawah
    }
  }

  return new Promise<HTMLImageElement>((selesai, gagal) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      selesai(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      gagal(new Error("foto tidak bisa dibaca"));
    };
    img.src = url;
  });
}

function ukuranAsli(gambar: Sumber) {
  if (gambar instanceof HTMLImageElement) {
    return { lebar: gambar.naturalWidth, tinggi: gambar.naturalHeight };
  }
  return { lebar: gambar.width, tinggi: gambar.height };
}

function keBlob(canvas: HTMLCanvasElement, kualitas: number): Promise<Blob> {
  return new Promise((selesai, gagal) => {
    canvas.toBlob(
      (blob) => (blob ? selesai(blob) : gagal(new Error("foto gagal diproses"))),
      "image/jpeg",
      kualitas,
    );
  });
}

function blobKeDataUrl(blob: Blob): Promise<string> {
  return new Promise((selesai, gagal) => {
    const pembaca = new FileReader();
    pembaca.onload = () => selesai(String(pembaca.result));
    pembaca.onerror = () => gagal(new Error("foto gagal diproses"));
    pembaca.readAsDataURL(blob);
  });
}

export type HasilKompres = { dataUrl: string; byte: number; lebar: number; tinggi: number };

export async function kompresFoto(file: File): Promise<HasilKompres> {
  const gambar = await bukaGambar(file);
  const { lebar, tinggi } = ukuranAsli(gambar);

  if (!lebar || !tinggi) throw new Error("foto tidak bisa dibaca");

  const skalaAwal = Math.min(1, SISI_MAKS / Math.max(lebar, tinggi));
  let skala = skalaAwal;
  let kualitas = KUALITAS_AWAL;
  let blob: Blob | null = null;
  let dimensi = { lebar: Math.round(lebar * skala), tinggi: Math.round(tinggi * skala) };

  const kanvas = document.createElement("canvas");
  const konteks = kanvas.getContext("2d");
  if (!konteks) throw new Error("browser tidak mendukung pemrosesan foto");

  for (let putaran = 0; putaran < PUTARAN_MAKS; putaran += 1) {
    dimensi = {
      lebar: Math.max(1, Math.round(lebar * skala)),
      tinggi: Math.max(1, Math.round(tinggi * skala)),
    };
    kanvas.width = dimensi.lebar;
    kanvas.height = dimensi.tinggi;
    konteks.fillStyle = "#ffffff";
    konteks.fillRect(0, 0, dimensi.lebar, dimensi.tinggi);
    konteks.drawImage(gambar, 0, 0, dimensi.lebar, dimensi.tinggi);

    blob = await keBlob(kanvas, kualitas);
    if (blob.size <= BATAS_BYTE) break;

    if (kualitas > KUALITAS_MIN) {
      kualitas = Math.max(KUALITAS_MIN, kualitas - 0.1);
    } else {
      skala *= 0.8;
    }
  }

  if (gambar instanceof ImageBitmap) gambar.close();
  if (!blob) throw new Error("foto gagal diproses");

  return { dataUrl: await blobKeDataUrl(blob), byte: blob.size, ...dimensi };
}
