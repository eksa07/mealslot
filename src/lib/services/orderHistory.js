import { holdExpired } from "./reservations";
import { nowJakarta } from "@/lib/time";
import { query } from "@/lib/db";
import { ORDER_STATUS } from "@/lib/constants";

// Riwayat pesanan satu pelanggan (maksimal 200 terbaru).
// active: yang masih berjalan, urut dari slot terdekat.
// finished: yang selesai atau dibatalkan, urut dari yang terbaru.
export async function listCustomerOrders(customerId) {
  const rows = await query(
    `SELECT r.guests, r.checked_in_at, r.table_number, r.no_show_at, r.starts_at, r.ends_at, r.arrival_deadline, r.hold_until, r.confirmed_at, o.id, o.order_code, o.order_type, o.total_amount, o.status,
            s.slot_date, s.slot_time,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count,
            (SELECT p.status FROM payments p WHERE p.order_id = o.id ORDER BY p.id DESC LIMIT 1) AS payment_status
     FROM orders o
     JOIN time_slots s ON s.id = o.slot_id
     LEFT JOIN reservations r ON r.order_id = o.id
     WHERE o.customer_id = ?
     ORDER BY s.slot_date DESC, s.slot_time DESC, o.id DESC
     LIMIT 200`,
    [customerId]
  );

  const now = nowJakarta().datetime;
  for (const row of rows) row.expired = holdExpired(row, now);
  const isFinished = (r) => r.expired || r.status === ORDER_STATUS.SELESAI || r.status === ORDER_STATUS.DIBATALKAN;
  return {
    active: rows.filter((r) => !isFinished(r)).reverse(),
    finished: rows.filter(isFinished),
  };
}
