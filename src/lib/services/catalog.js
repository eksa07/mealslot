import { createHash } from "node:crypto";
import sharp from "sharp";
import { pool } from "@/lib/db";
import { PHOTO_LIMIT } from "@/lib/menuPhoto";
import { isCloudKey, photoURL } from "@/lib/storage/cloud.mjs";
import { MenuError, readPhoto, savePhoto, discardPhoto } from "./menuPhotos";
import { parseMenuInput } from "./menus";

const MAX = 16 * 1024 * 1024;
const format = "mealslot.catalog.v1";
const normalize = s => s.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
const check = (ok, message) => { if (!ok) throw new MenuError(message); };

async function readBytes(message, max) {
  const error = "Berkas terlalu besar atau kosong.";
  check(message.body && Number(message.headers.get("content-length") || 0) <= max, error);
  const reader = message.body.getReader();
  let size = 0;
  const chunks = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new MenuError(error, 413);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

async function snapshot(db, lock = false) {
  const suffix = lock ? " FOR UPDATE" : "";
  const [categories] = await db.query("SELECT id,name FROM categories ORDER BY id" + suffix);
  const [menus] = await db.query("SELECT id,name,description,price,is_available,image_key,category_id FROM menus ORDER BY id" + suffix);
  return { categories, menus };
}

async function current() {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const data = await snapshot(db);
    await db.commit();
    return data;
  } catch (err) {
    await db.rollback().catch(() => {});
    throw err;
  } finally { db.release(); }
}

async function picture(key) {
  if (!isCloudKey(key)) return readPhoto(key);
  // Hanya URL Cloudinary yang dibentuk server dari kunci milik database.
  const response = await fetch(photoURL(key), {
    headers: { Accept: "image/webp,image/jpeg,image/png" },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error("cloud");
  return readBytes(response, PHOTO_LIMIT);
}

// Baca format dari isi gambar. Ekstensi URL belum tentu sesuai.
async function exportPhoto(key) {
  const source = await picture(key);
  if (!source?.length || source.length > PHOTO_LIMIT) throw new Error("size");
  const bytes = Buffer.from(source);
  const img = sharp(bytes, { limitInputPixels: 24000000, failOn: "warning" });
  const info = await img.metadata();
  if (!["webp", "jpeg", "png", "avif", "heif"].includes(info.format) ||
      (info.pages || 1) !== 1) throw new Error("format");
  if (info.format === "webp") {
    // Pastikan isi dapat didekode, lalu pertahankan WebP asli tanpa kompresi ulang.
    await img.clone().resize(1, 1).raw().toBuffer();
    return bytes.toString("base64");
  }
  const converted = await img.rotate().resize(1200, 1200, {
    fit: "inside", withoutEnlargement: true
  }).webp({ quality: 82 }).toBuffer();
  if (converted.length > PHOTO_LIMIT) throw new Error("size");
  return converted.toString("base64");
}

function unique(set, name) {
  const key = normalize(name);
  check(!set.has(key), "Nama ganda: " + name + ". Bedakan namanya di Kelola Menu sebelum ekspor atau impor.");
  set.add(key);
}

async function validate(data) {
  check(data?.format === format && Array.isArray(data.categories) && Array.isArray(data.menus),
    "Pilih file JSON dari Ekspor katalog MealSlot.");
  check(data.menus.length <= 300 && data.categories.length <= 150, "Batas 300 menu dan 150 kategori per berkas.");
  const groups = new Set(), names = new Set();
  for (const name of data.categories) {
    check(typeof name === "string" && name.trim() && name === name.trim() && name.length <= 100, "Nama kategori tidak valid.");
    unique(groups, name);
  }
  for (const [i, item] of data.menus.entries()) {
    const msg = "Data menu ke-" + (i + 1) + " tidak valid.";
    check(typeof item?.name === "string" && typeof item.available === "boolean" &&
      typeof item.description === "string" && Number.isInteger(item.price) &&
      (item.category === null || data.categories.includes(item.category)), msg);
    const parsed = parseMenuInput({ name: item.name, price: item.price, description: item.description });
    check(!parsed.error, msg + " " + parsed.error);
    item.name = parsed.data.name;
    unique(names, item.name);
    if (item.photo === null) continue;
    const bad = "Foto tidak valid untuk " + item.name + ". Gunakan hasil ekspor asli.";
    check(typeof item.photo === "string" && item.photo.length <= PHOTO_LIMIT * 4 / 3, bad);
    const buffer = Buffer.from(item.photo, "base64");
    check(buffer.length && buffer.toString("base64") === item.photo, bad);
    const meta = await sharp(buffer, {limitInputPixels: 24000000}).metadata().catch(() => null);
    check(meta?.format === "webp" && (meta.pages || 1) === 1, bad);
  }
}

export async function exportCatalog(photos) {
  const { categories, menus } = await current();
  const groups = new Map(categories.map(c => [c.id, c.name]));
  const data = { format, created: new Date().toISOString(), categories: [...groups.values()], menus: [] };
  const missingPhotos = [];
  const tooLarge = "Katalog melebihi 16 MB. Coba ekspor tanpa foto.";
  let size = Buffer.byteLength(JSON.stringify(data));
  for (const row of menus) {
    let photo = null;
    if (photos && row.image_key) {
      try {
        photo = await exportPhoto(row.image_key);
      } catch (error) {
        console.warn("Ekspor foto menu", row.id, error.code || error.name);
        missingPhotos.push(row.name);
      }
    }
    const item = { name: row.name, price: row.price, description: row.description ?? "",
      available: Boolean(row.is_available), category: groups.get(row.category_id) ?? null, photo };
    size += Buffer.byteLength(JSON.stringify(item)) + 1;
    check(size <= MAX, tooLarge);
    data.menus.push(item);
  }
  if (missingPhotos.length) data.missingPhotos = missingPhotos;
  await validate(data);
  const json = JSON.stringify(data);
  check(Buffer.byteLength(json) <= MAX, tooLarge);
  return json;
}

function plan(data, state, mode, hash) {
  const groups = new Map(state.categories.map(c => [normalize(c.name), c.id]));
  const index = new Map();
  for (const row of state.menus) {
    const key = normalize(row.name);
    index.set(key, index.has(key) ? false : row);
  }
  const additions = data.categories.filter(s => !groups.has(normalize(s)));
  const rows = data.menus.map(item => {
    const old = index.get(normalize(item.name));
    check(old !== false, "Ada beberapa menu tujuan bernama " + item.name + ". Bedakan nama lebih dulu.");
    return { item, old, action: !old ? "Tambah" : mode === "update" ? "Perbarui" : "Lewati" };
  });
  const revision = createHash("sha256").update(JSON.stringify([hash, mode, state])).digest("hex");
  const preview = { revision, additions, rows: rows.map(({item, old, action}) => ({
    name:item.name, action, category:item.category, available:item.available, price:item.price,
    before:old?.price ?? null, photo:action === "Lewati" ? "Tetap" : item.photo ? "Salin" : old?.image_key ? "Tetap" : "Tanpa foto"
  })) };
  return { preview, groups, rows };
}

export async function importCatalog(request, mode, expected) {
  check(["skip","update"].includes(mode), "Pilih aturan untuk nama yang sama.");
  const bytes = await readBytes(request, MAX);
  let data;
  try { data = JSON.parse(bytes.toString("utf8")); }
  catch { throw new MenuError("File JSON rusak atau bukan katalog MealSlot."); }
  await validate(data);
  const hash = createHash("sha256").update(bytes).digest("hex");
  const { preview, groups, rows } = plan(data, await current(), mode, hash);
  if (expected === null) return preview;
  const stale = () => new MenuError("Katalog berubah. Klik Pratinjau lagi sebelum mengimpor.", 409);
  if (expected !== preview.revision) throw stale();

  const fresh = [], previous = [];
  let db, committing = false;
  try {
    // Unggah sebelum membuka transaksi agar koneksi lambat tidak mengunci tabel.
    for (const row of rows) {
      if (row.action === "Lewati" || !row.item.photo) continue;
      const file = new File([Buffer.from(row.item.photo,"base64")], "menu.webp", {type:"image/webp"});
      row.newKey = await savePhoto(file);
      fresh.push(row.newKey);
    }
    db = await pool.getConnection();
    await db.beginTransaction();
    const locked = await snapshot(db, true);
    if (plan(data, locked, mode, hash).preview.revision !== expected) throw stale();
    for (const name of preview.additions) {
      const [res] = await db.execute("INSERT INTO categories (name) VALUES (?)",[name]);
      groups.set(normalize(name),res.insertId);
    }
    for (const { item, old, action, newKey } of rows) {
      if (action === "Lewati") continue;
      const values = [item.name, item.description || null, item.price, Number(item.available),
        newKey ?? old?.image_key ?? null, item.category === null ? null : groups.get(normalize(item.category))];
      if (!old) {
        await db.execute("INSERT INTO menus (name,description,price,is_available,image_key,category_id) VALUES (?,?,?,?,?,?)",values);
      } else {
        await db.execute("UPDATE menus SET name=?,description=?,price=?,is_available=?,image_key=?,category_id=? WHERE id=?", [...values,old.id]);
        if (newKey && old.image_key && locked.menus.filter(m => m.image_key === old.image_key).length === 1)
          previous.push(old.image_key);
      }
    }
    committing = true;
    await db.commit();
  } catch (error) {
    if (db) await db.rollback().catch(() => {});
    if (!committing) for (const key of fresh) await discardPhoto(key);
    if (error.code === "ER_DUP_ENTRY") throw new MenuError("Nama kategori bentrok. Periksa nama dan aksen pada kategori.",409);
    throw error;
  } finally { db?.release(); }
  for (const key of previous) await discardPhoto(key);
  return preview;
}
