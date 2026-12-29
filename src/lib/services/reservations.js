import { pool } from "@/lib/db";
import { nowJakarta } from "@/lib/time";

// Semua waktu berbentuk YYYY-MM-DD HH:mm:ss WIB. UTC hanya untuk aritmetika kalender.
export function addMinutes(value, minutes) {
  const ms = Date.parse(value.replace(" ", "T") + "Z");
  return new Date(ms + Number(minutes) * 60000).toISOString().slice(0, 19).replace("T", " ");
}

// Interval [mulai, akhir). Gabungkan perubahan di waktu yang sama sebelum menghitung puncak.
export function seatsLeft(capacity, start, end, rows) {
  const changes = new Map();
  const add = (at, n) => changes.set(at, (changes.get(at) || 0) + n);
  for (const row of rows) {
    if (row.starts_at >= end || row.ends_at <= start) continue;
    add(row.starts_at < start ? start : row.starts_at, Number(row.guests));
    add(row.ends_at, -Number(row.guests));
  }
  let peak = 0, count = 0;
  for (const at of [...changes.keys()].sort()) {
    count += changes.get(at);
    peak = Math.max(peak, count);
  }
  return Math.max(0, Number(capacity) - peak);
}

export async function allocations(conn, start, end, now) {
  const [rows] = await conn.execute(
    `SELECT r.starts_at, r.ends_at, r.guests FROM reservations r
     JOIN orders o ON o.id = r.order_id
     WHERE r.ends_at > ? AND r.starts_at < ?
       AND o.status NOT IN ('selesai', 'dibatalkan')
       AND (r.confirmed_at IS NOT NULL OR r.hold_until > ?)`,
    [start, end, now]
  );
  return rows;
}

// Daftar slot sudah urut. Hanya kuota yang diteruskan ke browser.
export async function withCapacity(slots, policy) {
  if (!slots.length || !policy.reservation_enabled) return slots;
  const startOf = s => s.start;
  const endOf = s => addMinutes(startOf(s), policy.duration_minutes);
  const rows = await allocations(pool, startOf(slots[0]), endOf(slots.at(-1)), nowJakarta().datetime);
  return slots.map(s => ({
    ...s, remaining: seatsLeft(policy.seat_capacity, startOf(s), endOf(s), rows),
  }));
}

export function holdExpired(row, now) {
  return Boolean(row.hold_until && !row.confirmed_at && row.hold_until <= now &&
    row.status === "menunggu_pembayaran");
}
