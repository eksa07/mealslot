import { discardPhoto, savePhoto, MenuError } from "./menuPhotos";
import { pool, query } from "@/lib/db";

// Daftar menu. onlyAvailable=true dipakai untuk tampilan pelanggan.
export async function listMenus({ onlyAvailable = false } = {}) {
  const where = onlyAvailable ? "WHERE is_available = 1" : "";
  return query(
    `SELECT id, name, description, price, is_available, image_key, category_id, created_at FROM menus ${where} ORDER BY id`
  );
}

export async function getMenu(id) {
  const rows = await query(
    "SELECT id, name, description, price, is_available, image_key, category_id, created_at FROM menus WHERE id = ?",
    [id]
  );
  return rows[0] || null;
}

// Validasi input menu. Mengembalikan { error } atau { data }.
export function parseMenuInput(body) {
  const name = String(body?.name ?? "").trim();
  const description = String(body?.description ?? "").trim();
  const price = Number(body?.price);

  if (name.length < 2 || name.length > 150) {
    return { error: "Nama menu harus 2 sampai 150 karakter." };
  }
  if (description.length > 1000) {
    return { error: "Deskripsi maksimal 1000 karakter." };
  }
  if (!Number.isInteger(price) || price < 1 || price > 10000000) {
    return { error: "Harga harus bilangan bulat antara 1 dan 10.000.000." };
  }
  const raw = body.category_id;
  const category_id = raw === undefined ? undefined : raw == null || raw === "" ? null : Number(raw);
  if (category_id != null && (!Number.isSafeInteger(category_id) || category_id < 1))
    return { error: "Kategori tidak valid." };
  const isAvailable = body?.is_available === false || body?.is_available === 0 ? 0 : 1;

  return { data: { name, category_id, description: description || null, price, is_available: isAvailable } };
}


// Simpan foto baru lebih dulu. Hapus foto lama hanya setelah transaksi berhasil.
async function changeMenu(id, data, { file, remove } = {}) {
  const fresh = file ? await savePhoto(file) : null;
  let conn, old, result;
  let committing = false;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();
    if (id) {
      const [[row]] = await conn.execute("SELECT * FROM menus WHERE id = ? FOR UPDATE", [id]);
      if (!row) throw new MenuError("Menu tidak ditemukan.", 404);
      old = row;
    }
    if (!data) {
      await conn.execute("DELETE FROM menus WHERE id = ?", [id]);
      result = old;
    } else {
      const key = fresh || (remove ? null : old?.image_key ?? null);
      const category = data.category_id === undefined ? old?.category_id ?? null : data.category_id;
      if (category !== null) {
        const [found] = await conn.execute("SELECT id FROM categories WHERE id=? LOCK IN SHARE MODE", [category]);
        if (!found.length) throw new MenuError("Kategori tidak ditemukan. Pilih kategori lain.", 409);
      }
      const fields = [data.name, data.description, data.price, data.is_available, key, category];
      if (id) {
        await conn.execute(
          "UPDATE menus SET name=?, description=?, price=?, is_available=?, image_key=?, category_id=? WHERE id=?",
          [...fields, id]
        );
      } else {
        const [created] = await conn.execute(
          "INSERT INTO menus (name, description, price, is_available, image_key, category_id) VALUES (?,?,?,?,?,?)", fields
        );
        id = created.insertId;
      }
      [[result]] = await conn.execute("SELECT * FROM menus WHERE id = ?", [id]);
    }
    committing = true;
    await conn.commit();
  } catch (e) {
    if (conn) await conn.rollback().catch(() => {});
    // Jika koneksi putus saat COMMIT, foto mungkin sudah dirujuk database.
    if (!committing) await discardPhoto(fresh);
    throw e;
  } finally {
    conn?.release();
  }
  if (old?.image_key && (!data || remove || fresh)) await discardPhoto(old.image_key);
  return result;
}

export const createMenu = (data, photo) => changeMenu(null, data, photo);
export const updateMenu = (id, data, photo) => changeMenu(id, data, photo);
export const deleteMenu = (id) => changeMenu(id, null);
