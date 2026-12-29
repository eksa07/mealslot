// Logika pesanan untuk pemilik: daftar per slot dan ubah status (FR-06, FR-09).
import { holdExpired } from "./reservations";
import { nowJakarta } from "@/lib/time";
import { pool, query } from "@/lib/db";
import { ORDER_STATUS, ORDER_TYPE, PAYMENT_STATUS, DELIVERY_STATUS } from "@/lib/constants";
import { nextStatus, isFinished } from "@/lib/orderFlow";
import { OrderError } from "@/lib/services/orders";

// Mengembalikan daftar slot yang punya pesanan, masing-masing berisi pesanannya.
// includeFinished = false: pesanan selesai dan dibatalkan disembunyikan.
export async function listOrdersBySlot({ includeFinished = false } = {}) {
  const where = includeFinished ? "" : "WHERE o.status NOT IN (?, ?)";
  const params = [PAYMENT_STATUS.PAID];
  if (!includeFinished) params.push(ORDER_STATUS.SELESAI, ORDER_STATUS.DIBATALKAN);

  const orders = await query(
    `SELECT r.guests, r.checked_in_at, r.table_number, r.no_show_at, r.starts_at, r.ends_at, r.arrival_deadline, r.hold_until, r.confirmed_at, o.id, o.order_code, o.order_type, o.delivery_address, o.notes, o.total_amount, o.status,
            o.slot_id, s.slot_date, s.slot_time, s.label, u.name AS customer_name,
            d.status AS delivery_status, k.name AS courier_name,
            EXISTS(SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = ?) AS is_paid
     FROM orders o
     JOIN time_slots s ON s.id = o.slot_id
     LEFT JOIN reservations r ON r.order_id = o.id
     JOIN users u ON u.id = o.customer_id
     LEFT JOIN deliveries d ON d.order_id = o.id
     LEFT JOIN users k ON k.id = d.courier_id
     ${where}
     ORDER BY s.slot_date, s.slot_time, o.id`,
    params
  );
  if (!orders.length) return [];

  const marks = orders.map(() => "?").join(",");
  const items = await query(
    `SELECT id, order_id, menu_name_snapshot, quantity FROM order_items
     WHERE order_id IN (${marks}) ORDER BY id`,
    orders.map((o) => o.id)
  );
  const itemsByOrder = new Map();
  for (const item of items) {
    if (!itemsByOrder.has(item.order_id)) itemsByOrder.set(item.order_id, []);
    itemsByOrder.get(item.order_id).push(item);
  }

  // Data sudah urut per waktu slot, jadi urutan kelompoknya ikut benar
  const slots = new Map();
  const now = nowJakarta().datetime;
  for (const o of orders) {
    const expired = holdExpired(o, now);
    if (!includeFinished && expired) continue;
    if (!slots.has(o.slot_id)) {
      slots.set(o.slot_id, {
        id: o.slot_id, date: o.slot_date, time: o.slot_time.slice(0, 5), label: o.label, orders: [],
      });
    }
    slots.get(o.slot_id).orders.push({
      id: o.id,
      code: o.order_code,
      type: o.order_type,
      address: o.delivery_address,
      guests: o.guests, expired,
      checkedIn: o.checked_in_at, table: o.table_number, noShow: o.no_show_at,
      confirmed: o.confirmed_at, deadline: o.arrival_deadline,
      late: now > o.arrival_deadline, early: now < o.starts_at, ended: now >= o.ends_at,
      notes: o.notes,
      total: o.total_amount,
      status: o.status,
      customer: o.customer_name,
      paid: Boolean(o.is_paid),
      courier: o.courier_name,
      deliveryStatus: o.delivery_status,
      items: itemsByOrder.get(o.id) || [],
    });
  }
  return [...slots.values()];
}

// Hanya boleh maju satu langkah sesuai alur, atau dibatalkan.
export async function changeOrderStatus(orderId, target) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // FOR UPDATE: pembayaran dan perubahan status bersamaan diproses bergantian
    const [rows] = await conn.execute(
      "SELECT id, order_code, order_type, status FROM orders WHERE id = ? FOR UPDATE",
      [orderId]
    );
    const order = rows[0];
    if (!order) throw new OrderError("Pesanan tidak ditemukan.", 404);
    if (isFinished(order.status)) throw new OrderError("Pesanan ini sudah berakhir.");

    if (target !== ORDER_STATUS.DIBATALKAN) {
      if (target !== nextStatus(order.status, order.order_type)) {
        throw new OrderError("Status sudah berubah atau tidak sesuai alur. Muat ulang halaman.");
      }
      if (target === ORDER_STATUS.SELESAI && order.order_type === ORDER_TYPE.DINE_IN) {
        const [[seat]] = await conn.execute(
          "SELECT checked_in_at FROM reservations WHERE order_id = ? FOR UPDATE", [order.id]);
        if (seat && !seat.checked_in_at)
          throw new OrderError("Catat kedatangan pelanggan sebelum menyelesaikan reservasi.");
      }
      if (target === ORDER_STATUS.DIPROSES) {
        const [paid] = await conn.execute(
          "SELECT id FROM payments WHERE order_id = ? AND status = ? LIMIT 1",
          [order.id, PAYMENT_STATUS.PAID]
        );
        if (!paid.length) throw new OrderError("Pesanan belum dibayar, jadi belum bisa diproses.");
      }
    }

    // Data pengiriman ikut disesuaikan
    if (order.order_type === ORDER_TYPE.DELIVERY) {
      if (target === ORDER_STATUS.DALAM_PENGIRIMAN) {
        const [delivery] = await conn.execute("SELECT id FROM deliveries WHERE order_id = ? FOR UPDATE", [order.id]);
        if (!delivery.length) throw new OrderError("Tugaskan kurir dulu sebelum mengirim.");
        await conn.execute("UPDATE deliveries SET status = ? WHERE order_id = ?", [DELIVERY_STATUS.DIANTAR, order.id]);
      } else if (target === ORDER_STATUS.SELESAI) {
        await conn.execute("UPDATE deliveries SET status = ? WHERE order_id = ?", [DELIVERY_STATUS.SELESAI, order.id]);
      } else if (target === ORDER_STATUS.DIBATALKAN) {
        await conn.execute("DELETE FROM deliveries WHERE order_id = ?", [order.id]);
      }
    }

    await conn.execute("UPDATE orders SET status = ? WHERE id = ?", [target, order.id]);
    await conn.commit();
    return { code: order.order_code, from: order.status, to: target };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
