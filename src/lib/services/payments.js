import { pool, query } from "@/lib/db";
import { nowJakarta } from "@/lib/time";
import { chargePayment, PAYMENT_METHOD } from "@/lib/payment";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/lib/constants";
import { OrderError } from "@/lib/services/orders";

// Percobaan pembayaran terbaru dari sebuah pesanan, atau null.
export async function getLatestPayment(orderId) {
  const rows = await query(
    "SELECT status, amount, reference_code, paid_at FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1",
    [orderId]
  );
  return rows[0] || null;
}

// Setiap percobaan disimpan sebagai baris baru. Sekali paid, tidak bisa dibayar lagi.
export async function payOrder(orderId, customerId, outcome) {

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Konfirmasi dan alokasi baru tidak boleh saling mendahului ketika masa tahan habis.
    await conn.execute("SELECT id FROM restaurant_settings WHERE id=1 LOCK IN SHARE MODE");
    // FOR UPDATE: dua klik bersamaan diproses bergantian, jadi tidak bisa paid dua kali
    const [orders] = await conn.execute(
      `SELECT id, order_code, slot_id, total_amount, status FROM orders
       WHERE id = ? AND customer_id = ? FOR UPDATE`,
      [orderId, customerId]
    );
    const order = orders[0];
    if (!order) throw new OrderError("Pesanan tidak ditemukan.", 404);
    if (order.status !== ORDER_STATUS.MENUNGGU_PEMBAYARAN) {
      throw new OrderError("Pesanan ini sudah tidak bisa dibayar.");
    }

    const [paid] = await conn.execute(
      "SELECT id FROM payments WHERE order_id = ? AND status = ? LIMIT 1 FOR UPDATE",
      [order.id, PAYMENT_STATUS.PAID]
    );
    if (paid.length) throw new OrderError("Pesanan ini sudah dibayar.");

    const [[seat]] = await conn.execute("SELECT hold_until FROM reservations WHERE order_id = ? FOR UPDATE", [order.id]);
    const now = nowJakarta();
    if (seat && seat.hold_until <= now.datetime)
      throw new OrderError("Batas pembayaran reservasi sudah lewat. Silakan pesan kembali.");
    const [slots] = await conn.execute(
      "SELECT id FROM time_slots WHERE id = ? AND TIMESTAMP(slot_date, slot_time) > ?",
      [order.slot_id, now.datetime]
    );
    if (!slots.length) throw new OrderError("Slot pesanan ini sudah lewat. Silakan buat pesanan baru.");

    const result = await chargePayment({ outcome });
    await conn.execute(
      `INSERT INTO payments (order_id, method, amount, status, reference_code, paid_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        order.id,
        PAYMENT_METHOD,
        order.total_amount, // selalu dari database, bukan dari browser
        result.status,
        result.reference,
        result.status === PAYMENT_STATUS.PAID ? now.datetime : null,
      ]
    );

    if (seat && result.status === PAYMENT_STATUS.PAID) {
      const confirmed = nowJakarta().datetime;
      if (confirmed >= seat.hold_until) throw new OrderError("Waktu reservasi habis. Silakan pesan kembali.");
      await conn.execute("UPDATE reservations SET confirmed_at = ? WHERE order_id = ?", [confirmed, order.id]);
    }
    await conn.commit();
    return { orderCode: order.order_code, status: result.status, reference: result.reference };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}
