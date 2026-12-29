// Tugas pengiriman untuk kurir (FR-11, FR-12).
import { pool, query } from "@/lib/db";
import { ORDER_STATUS, DELIVERY_STATUS } from "@/lib/constants";
import { OrderError } from "@/lib/services/orders";

// Hanya tugas milik kurir ini: semua yang belum selesai + 20 riwayat terakhir.
export async function listCourierTasks(courierId) {
  const select = `SELECT d.id, d.status, o.order_code, o.status AS order_status, o.delivery_address,
            o.total_amount, u.name AS customer_name, s.slot_date, s.slot_time
     FROM deliveries d
     JOIN orders o ON o.id = d.order_id
     JOIN users u ON u.id = o.customer_id
     JOIN time_slots s ON s.id = o.slot_id
     WHERE d.courier_id = ?`;
  const active = await query(`${select} AND d.status <> ? ORDER BY s.slot_date, s.slot_time, d.id`, [
    courierId, DELIVERY_STATUS.SELESAI,
  ]);
  const done = await query(`${select} AND d.status = ? ORDER BY d.updated_at DESC LIMIT 20`, [
    courierId, DELIVERY_STATUS.SELESAI,
  ]);

  const ids = [...active, ...done].map((t) => t.order_code);
  const items = ids.length
    ? await query(
        `SELECT o.order_code, i.menu_name_snapshot AS name, i.quantity FROM order_items i
         JOIN orders o ON o.id = i.order_id
         WHERE o.order_code IN (${ids.map(() => "?").join(",")}) ORDER BY i.id`,
        ids
      )
    : [];
  const withItems = (t) => ({ ...t, items: items.filter((i) => i.order_code === t.order_code) });
  return { active: active.map(withItems), done: done.map(withItems) };
}

// ditugaskan -> diantar -> selesai. Status pesanan ikut berubah dalam transaksi yang sama.
export async function advanceDelivery(deliveryId, courierId, target) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [found] = await conn.execute(
      "SELECT order_id FROM deliveries WHERE id = ? AND courier_id = ?",
      [deliveryId, courierId]
    );
    if (!found.length) throw new OrderError("Tugas tidak ditemukan.", 404);
    const orderId = found[0].order_id;

    // Urutan penguncian sama dengan sisi pemilik: orders dulu, baru deliveries
    const [[order]] = await conn.execute("SELECT order_code, status FROM orders WHERE id = ? FOR UPDATE", [orderId]);
    const [[delivery]] = await conn.execute(
      "SELECT status FROM deliveries WHERE id = ? AND courier_id = ? FOR UPDATE",
      [deliveryId, courierId]
    );
    if (!delivery) throw new OrderError("Tugas sudah dialihkan.", 404);

    let orderStatus;
    if (target === DELIVERY_STATUS.DIANTAR && delivery.status === DELIVERY_STATUS.DITUGASKAN
        && order.status === ORDER_STATUS.DIPROSES) {
      orderStatus = ORDER_STATUS.DALAM_PENGIRIMAN;
    } else if (target === DELIVERY_STATUS.SELESAI && delivery.status === DELIVERY_STATUS.DIANTAR
        && order.status === ORDER_STATUS.DALAM_PENGIRIMAN) {
      orderStatus = ORDER_STATUS.SELESAI;
    } else {
      throw new OrderError("Status sudah berubah. Muat ulang halaman.");
    }

    await conn.execute("UPDATE deliveries SET status = ? WHERE id = ?", [target, deliveryId]);
    await conn.execute("UPDATE orders SET status = ? WHERE id = ?", [orderStatus, orderId]);
    await conn.commit();
    return { code: order.order_code, status: target };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
