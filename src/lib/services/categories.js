import { query } from "@/lib/db";
import { OrderError } from "@/lib/services/orders";

export function listCategories() {
  return query("SELECT id, name FROM categories ORDER BY name, id");
}

export async function changeCategory(method, input) {
  const id = input?.id;
  const name = typeof input?.name === "string" ? input.name.trim().replace(/\s+/g, " ") : "";
  if (method !== "POST" && (!Number.isInteger(id) || id < 1)) throw new OrderError("ID kategori tidak valid.", 400);
  if (method !== "DELETE" && (!name || name.length > 100))
    throw new OrderError("Nama kategori harus 1–100 karakter.", 400);
  try {
    if (method === "POST") {
      const row = await query("INSERT INTO categories (name) VALUES (?)", [name]);
      return row.insertId;
    }
    // FK ON DELETE SET NULL mempertahankan semua menu.
    const result = method === "DELETE"
      ? await query("DELETE FROM categories WHERE id=?", [id])
      : await query("UPDATE categories SET name=? WHERE id=?", [name, id]);
    if (!result.affectedRows) throw new OrderError("Kategori sudah berubah. Muat ulang daftar.", 409);
    return id;
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw new OrderError("Nama kategori sudah digunakan.", 409);
    throw e;
  }
}
