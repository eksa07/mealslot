// Akun kurir dan penugasan pengiriman (FR-07, FR-08).
import { pool, query } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { ROLES, ORDER_TYPE, ORDER_STATUS, DELIVERY_STATUS } from "@/lib/constants";
import { OrderError } from "@/lib/services/orders";

export function listCouriers() {
  return query(
    `SELECT u.id, u.name, u.email, u.is_active,
            (SELECT COUNT(*) FROM deliveries d WHERE d.courier_id = u.id AND d.status <> ?) AS active_tasks
     FROM users u WHERE u.role = ? ORDER BY u.is_active DESC, u.name`,
    [DELIVERY_STATUS.SELESAI, ROLES.KURIR]
  );
}

function checkPassword(password) {
  if (password.length < 6 || password.length > 72) {
    throw new OrderError("Password harus 6 sampai 72 karakter.", 400);
  }
}

export async function createCourier(body) {
  const name = String(body?.name ?? "").trim();
  const email = String(body?.email ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  if (name.length < 2 || name.length > 100) throw new OrderError("Nama harus 2 sampai 100 karakter.", 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) {
    throw new OrderError("Format email tidak valid.", 400);
  }
  checkPassword(password);

  try {
    await query("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)", [
      name, email, await hashPassword(password), ROLES.KURIR,
    ]);
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") throw new OrderError("Email sudah terdaftar.");
    throw e;
  }
  return email;
}

// Akun tidak dihapus (riwayat pengiriman tetap ada), hanya dinonaktifkan.
export async function updateCourier(id, body) {
  const rows = await query("SELECT email FROM users WHERE id = ? AND role = ?", [id, ROLES.KURIR]);
  if (!rows.length) throw new OrderError("Kurir tidak ditemukan.", 404);

  if (typeof body?.password === "string") {
    checkPassword(body.password);
    await query("UPDATE users SET password_hash = ? WHERE id = ?", [await hashPassword(body.password), id]);
    return `Password kurir ${rows[0].email} diganti`;
  }
  if (typeof body?.is_active !== "boolean") throw new OrderError("Data tidak valid.", 400);

  if (!body.is_active) {
    const busy = await query("SELECT 1 FROM deliveries WHERE courier_id = ? AND status <> ? LIMIT 1", [
      id, DELIVERY_STATUS.SELESAI,
    ]);
    if (busy.length) throw new OrderError("Kurir masih punya tugas. Alihkan atau selesaikan dulu.");
  }
  await query("UPDATE users SET is_active = ? WHERE id = ?", [body.is_active ? 1 : 0, id]);
  return `Kurir ${rows[0].email} ${body.is_active ? "diaktifkan" : "dinonaktifkan"}`;
}

// Satu pesanan (orderId) atau semua delivery pada satu slot (slotId).
export async function assignCourier({ courierId, orderId, slotId }) {
  const target = orderId || slotId;
  if (!Number.isInteger(courierId) || !Number.isInteger(target) || target < 1) {
    throw new OrderError("Pilih kurir terlebih dahulu.", 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [couriers] = await conn.execute(
      "SELECT name FROM users WHERE id = ? AND role = ? AND is_active = 1 FOR UPDATE",
      [courierId, ROLES.KURIR]
    );
    if (!couriers.length) throw new OrderError("Kurir tidak ditemukan atau nonaktif.", 404);

    // Yang sudah diantar atau selesai tidak boleh dipindah
    const [orders] = await conn.execute(
      `SELECT o.id, o.status FROM orders o
       LEFT JOIN deliveries d ON d.order_id = o.id
       WHERE ${orderId ? "o.id" : "o.slot_id"} = ? AND o.order_type = ? AND o.status IN (?, ?)
         AND (d.id IS NULL OR d.status = ?)
       FOR UPDATE`,
      [target, ORDER_TYPE.DELIVERY, ORDER_STATUS.DIPROSES, ORDER_STATUS.DALAM_PENGIRIMAN, DELIVERY_STATUS.DITUGASKAN]
    );
    if (!orders.length) throw new OrderError("Tidak ada pesanan delivery yang bisa ditugaskan.");

    for (const o of orders) {
      const status =
        o.status === ORDER_STATUS.DALAM_PENGIRIMAN ? DELIVERY_STATUS.DIANTAR : DELIVERY_STATUS.DITUGASKAN;
      await conn.execute(
        `INSERT INTO deliveries (order_id, courier_id, status) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE courier_id = VALUES(courier_id), assigned_at = CURRENT_TIMESTAMP`,
        [o.id, courierId, status]
      );
    }

    await conn.commit();
    return { count: orders.length, courier: couriers[0].name };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
