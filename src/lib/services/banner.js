import { pool, query } from "@/lib/db";
import { bannerFields, bannerModes, defaultBanner } from "@/lib/bannerOptions";
import { photoError } from "@/lib/menuPhoto";
import { MenuError, validKey } from "./menuPhotos";

function publicBanner(data, key) {
  return { ...data, photo: validKey(key) ? "/api/menu-images/" + key : "" };
}

export async function getBanner() {
  try {
    const [row] = await query("SELECT * FROM storefront_banner WHERE id=1");
    if (!row) return defaultBanner;
    return publicBanner({ mode: row.mode, badge: row.badge, title: row.title,
      description: row.description, color: row.color }, row.image_key);
  } catch (e) {
    // Instalasi lama tetap dapat membuka beranda sebelum banner pertama disimpan.
    if (e.code === "ER_NO_SUCH_TABLE") return defaultBanner;
    throw e;
  }
}

export async function prepareBanner(input) {
  const file = input.banner_photo;
  if (input.banner === undefined && file === undefined) return null;
  let raw;
  try { raw = JSON.parse(input.banner); } catch { throw new MenuError("Data banner tidak valid."); }
  if (typeof raw?.mode !== "string" || !Object.hasOwn(bannerModes, raw.mode))
    throw new MenuError("Pilih tampilan banner.");
  if (typeof raw.color !== "string" || (raw.color && !/^#[a-f0-9]{6}$/i.test(raw.color)))
    throw new MenuError("Warna banner tidak valid.");
  const values = { mode: raw.mode, color: raw.color };
  for (const { key, label, max } of bannerFields) {
    if (typeof raw[key] !== "string" || raw[key].length > max)
      throw new MenuError(label + " banner maksimal " + max + " karakter.");
    values[key] = raw[key].trim();
  }
  if (values.mode === "custom" && !values.title) throw new MenuError("Isi judul banner terlebih dahulu.");
  if (file !== undefined) {
    if (!(file instanceof File) || raw.remove === true) throw new MenuError("Pilihan foto banner tidak valid.");
    if (photoError(file)) throw new MenuError(photoError(file));
  }
  // DDL dijalankan sebelum transaksi karena MySQL melakukan COMMIT implisit.
  await pool.query(`CREATE TABLE IF NOT EXISTS storefront_banner (
    id TINYINT UNSIGNED PRIMARY KEY, mode VARCHAR(12) NOT NULL,
    badge VARCHAR(24) NOT NULL, title VARCHAR(64) NOT NULL,
    description VARCHAR(140) NOT NULL, color VARCHAR(7) NOT NULL,
    image_key VARCHAR(100) NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  return { values, file, remove: raw.remove === true };
}

// Pemanggil sudah mengunci dan memeriksa revisi profil restoran.
export async function writeBanner(conn, { values, remove }, fresh) {
  const [[row]] = await conn.execute("SELECT image_key FROM storefront_banner WHERE id=1 FOR UPDATE");
  const key = fresh || (remove ? null : row?.image_key ?? null);
  const params = [values.mode, values.badge, values.title, values.description, values.color, key];
  await conn.execute(row
    ? "UPDATE storefront_banner SET mode=?,badge=?,title=?,description=?,color=?,image_key=? WHERE id=1"
    : "INSERT INTO storefront_banner (id,mode,badge,title,description,color,image_key) VALUES (1,?,?,?,?,?,?)", params);
  return { data: publicBanner(values, key), obsolete: row?.image_key !== key ? row?.image_key : null };
}
