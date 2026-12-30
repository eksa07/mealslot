import { isLocalKey, isCloudKey, upload, destroy } from "../storage/cloud.mjs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import sharp from "sharp";
import { PHOTO_LIMIT, photoError } from "@/lib/menuPhoto";

export class MenuError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function menuFailure(e) {
  if (e instanceof MenuError) return Response.json({ message: e.message }, { status: e.status });
  console.error("Menu:", e.code || e.name);
  return Response.json({ message: "Gagal menyimpan menu. Periksa koneksi dan data menu." }, { status: 500 });
}

// Batasi panjang permintaan juga saat browser mengirim tanpa Content-Length.
export async function readMenu(request, photoCount = 1) {
  const type = request.headers.get("content-type") || "";
  const limit = PHOTO_LIMIT * photoCount + 65536;
  const tooBig = () => new MenuError("Ukuran unggahan terlalu besar. Maksimal 3 MB per foto.", 413);
  if (Number(request.headers.get("content-length")) > limit) throw tooBig();
  try {
    const reader = request.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw tooBig();
      }
      chunks.push(value);
    }
    const body = new Response(new Blob(chunks), { headers: { "Content-Type": type } });
    if (type.startsWith("application/json")) return { input: await body.json() };
    const form = await body.formData();
    const input = Object.fromEntries(form);
    input.is_available = !["false", "0"].includes(input.is_available);
    const file = form.get("photo");
    const remove = form.get("remove_photo") === "1";
    if (file && remove) throw new MenuError("Pilih ganti atau hapus foto.");
    if (file && photoError(file)) throw new MenuError(photoError(file));
    return { input, file, remove };
  } catch (e) {
    if (e instanceof MenuError) throw e;
    throw new MenuError("Data menu tidak valid.");
  }
}

function directory() {
  const dir = process.env.MENU_MEDIA_DIR;
  if (dir && path.isAbsolute(dir)) return dir;
  if (dir || process.env.NODE_ENV === "production") {
    throw new MenuError("Atur MENU_MEDIA_DIR ke folder permanen dengan jalur absolut.", 503);
  }
  return path.join(process.cwd(), ".mealslot-media");
}

export function validKey(key) {
  return isLocalKey(key) || isCloudKey(key);
}

export async function readPhoto(key) {
  if (!isLocalKey(key)) return null;
  return readFile(path.join(directory(), key));
}

export async function discardPhoto(key) {
  if (!validKey(key)) return;
  try {
    if (isCloudKey(key)) return await destroy(key);
    await unlink(path.join(directory(), key));
  } catch (e) {
    if (e.code !== "ENOENT") console.warn("Foto lama belum terhapus:", key);
  }
}

export async function savePhoto(file) {
  const mode = process.env.MEDIA_DRIVER || "local";
  let bytes;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000, failOn: "warning" });
    const meta = await image.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format) ||
        file.type !== "image/" + meta.format || (meta.pages || 1) !== 1) throw new Error();
    bytes = await image.rotate().resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 }).toBuffer();
  } catch {
    throw new MenuError("Foto tidak dapat dibaca. Gunakan JPG, PNG atau WebP statis hingga 24 megapiksel.");
  }
  if (mode === "cloudinary") {
    try { return await upload(bytes); }
    catch { throw new MenuError("Unggahan gagal. Periksa kredensial, kuota dan jaringan Cloudinary. Foto sebelumnya tetap tersimpan.", 503); }
  }
  if (mode !== "local") throw new MenuError("MEDIA_DRIVER tidak dikenal.", 503);
  const dir = directory();
  const key = randomUUID() + ".webp";
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, key), bytes, { flag: "wx" });
    return key;
  } catch {
    throw new MenuError("Foto gagal disimpan. Periksa ruang dan izin tulis folder foto.", 503);
  }
}
