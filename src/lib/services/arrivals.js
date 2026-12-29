import { pool } from "@/lib/db";
import { nowJakarta } from "@/lib/time";
import { isFinished } from "@/lib/orderFlow";
import { OrderError } from "./orders";

// Waktu server WIB dan janji yang disimpan saat checkout tetap berlaku
// sekalipun fitur reservasi telah dimatikan pemilik.
export async function recordArrival(id, input) {
  const action = input?.action;
  if (!["check_in", "no_show"].includes(action) || typeof input.code !== "string")
    throw new OrderError("Periksa tindakan dan kode pesanan.", 400);
  const raw = input.table ?? "";
  if (typeof raw !== "string" || raw.length > 30 || Array.from(raw).some(ch => ch.charCodeAt(0) < 32))
    throw new OrderError("Nomor meja maksimal 30 karakter tanpa baris baru.", 400);
  const table = raw.trim().replace(/\s+/gu, " ").toUpperCase();
  if (table.length > 30) throw new OrderError("Nomor meja maksimal 30 karakter.", 400);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    // Urutan kunci sama dengan checkout. Dua petugas tidak bisa mengisi meja yang sama bersamaan.
    await conn.execute("SELECT id FROM restaurant_settings WHERE id=1 FOR UPDATE");
    const [[o]] = await conn.execute(
      "SELECT order_type, order_code, status FROM orders WHERE id=? FOR UPDATE", [id]);
    if (!o || o.order_type !== "dine_in") throw new OrderError("Reservasi tidak ditemukan.", 404);
    if (o.order_code !== input.code.trim().toUpperCase())
      throw new OrderError("Kode pesanan tidak cocok.", 400);
    const [[r]] = await conn.execute("SELECT * FROM reservations WHERE order_id=? FOR UPDATE", [id]);
    if (!r) throw new OrderError("Pesanan ini tidak memiliki reservasi.", 404);
    if (isFinished(o.status) || r.no_show_at || r.checked_in_at)
      throw new OrderError("Kedatangan sudah dicatat atau pesanan sudah berakhir.");
    const [[paid]] = await conn.execute(
      "SELECT id FROM payments WHERE order_id=? AND status='paid' LIMIT 1", [id]);
    if (!r.confirmed_at || !paid) throw new OrderError("Reservasi belum lunas dan terkonfirmasi.");
    const now = nowJakarta().datetime;
    const late = now > r.arrival_deadline;
    if (action === "no_show") {
      if (!late) throw new OrderError("Toleransi kedatangan belum habis.");
      // Status terminal melepaskan kursi. Riwayat dan nominal pembayaran tetap utuh.
      await conn.execute("UPDATE reservations SET no_show_at=? WHERE order_id=?", [now, id]);
      await conn.execute("UPDATE orders SET status='dibatalkan' WHERE id=?", [id]);
    } else {
      if (now < r.starts_at) throw new OrderError("Check-in dibuka pada jam kedatangan.");
      if (now >= r.ends_at) throw new OrderError("Durasi reservasi sudah berakhir.");
      if (late && input.accept_late !== true)
        throw new OrderError("Tamu terlambat. Muat ulang dan konfirmasi penerimaan tamu.");
      if (table) {
        const [[taken]] = await conn.execute(
          `SELECT r.id FROM reservations r JOIN orders o ON o.id=r.order_id
           WHERE r.table_number=? AND r.checked_in_at IS NOT NULL
             AND o.status NOT IN ('selesai','dibatalkan') LIMIT 1`, [table]);
        if (taken) throw new OrderError("Meja ini masih dipakai. Selesaikan kunjungan sebelumnya atau pilih meja lain.");
      }
      await conn.execute("UPDATE reservations SET checked_in_at=?, table_number=? WHERE order_id=?",
        [now, table || null, id]);
    }
    await conn.commit();
    return { code: o.order_code, action, at: now };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
