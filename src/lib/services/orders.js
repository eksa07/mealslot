import { scheduleState } from "./weeklySchedule";
import { checkoutStatus, duringService } from "@/lib/serviceHours";
import { allocations, seatsLeft, addMinutes, holdExpired } from "./reservations";
import { policyFromRow, policyProblem } from "@/lib/reservationPolicy";
import { enabledServices } from "./restaurant";
import { randomBytes } from "crypto";
import { pool, query } from "@/lib/db";
import { nowJakarta } from "@/lib/time";
import { ORDER_STATUS, ORDER_TYPE } from "@/lib/constants";

export class OrderError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}

// Validasi input. Harga dan total dari browser sengaja diabaikan.
export function parseOrderInput(body) {
  const notes = body?.notes ?? "";
  if (typeof notes !== "string" || notes.trim().length > 300)
    return { error: "Catatan maksimal 300 karakter." };
  const type = body?.order_type;
  if (!Object.values(ORDER_TYPE).includes(type)) return { error: "Pilih jenis pesanan." };

  const slotId = Number(body?.slot_id);
  if (!Number.isInteger(slotId) || slotId < 1) return { error: "Pilih slot waktu." };

  const items = Array.isArray(body?.items) ? body.items : [];
  const valid = items.every(
    (i) => Number.isInteger(i?.id) && i.id > 0 && Number.isInteger(i?.qty) && i.qty >= 1 && i.qty <= 99
  );
  if (!items.length || items.length > 50 || !valid || new Set(items.map((i) => i.id)).size !== items.length) {
    return { error: "Isi keranjang tidak valid." };
  }

  let address = null;
  if (type === ORDER_TYPE.DELIVERY) {
    address = String(body?.delivery_address ?? "").trim();
    if (address.length < 10 || address.length > 500) {
      return { error: "Alamat pengiriman harus 10 sampai 500 karakter." };
    }
  }

  return { data: { slotStart: body?.slot_start, guests: body?.guests, type, slotId, address, notes: notes.trim() || null, items: items.map((i) => ({ id: i.id, qty: i.qty, seen: i.unit_price })) } };
}

function makeOrderCode(date) {
  return `MS-${date.slice(2).replaceAll("-", "")}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

// Semua disimpan dalam satu transaksi: gagal satu, batal semua.
export async function createOrder(customerId, { slotStart, guests, type, slotId, address, notes = null, items }) {

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Semua jam makan memakai sumber kursi yang sama, termasuk jam yang beririsan.
    // Ambil kunci sebelum pembacaan biasa pertama agar snapshot mencakup pemesan sebelumnya.
    const dine = type === ORDER_TYPE.DINE_IN;
    const [[settings]] = await conn.execute(
      "SELECT * FROM restaurant_settings WHERE id=1 " + (dine ? "FOR UPDATE" : "LOCK IN SHARE MODE")
    );
    if (!settings || !enabledServices(settings)[type]) {
      throw new OrderError("Layanan ini sudah tidak tersedia. Pilih layanan lain.");
    }

    const state = await scheduleState(conn);
    const now = nowJakarta();
    const status = checkoutStatus(state, now);
    if (!status.open) throw new OrderError(status.message);
    const policy = policyFromRow(settings);
    const reserve = dine && policy.reservation_enabled;
    if (reserve && policyProblem(policy, true)) throw new OrderError("Pengaturan reservasi belum lengkap.");
    if (reserve && (!Number.isInteger(guests) || guests < 1 || guests > settings.max_guests))
      throw new OrderError("Isi jumlah tamu 1 sampai " + settings.max_guests + " orang.", 400);
    if (!reserve && guests != null)
      throw new OrderError("Reservasi tidak tersedia. Periksa kembali pilihan layanan.");

    // FOR UPDATE: slot dan menu dikunci sampai pesanan tersimpan
    const [slots] = await conn.execute(
      "SELECT id, slot_date, slot_time FROM time_slots WHERE id = ? AND is_open = 1 AND TIMESTAMP(slot_date, slot_time) > ? FOR UPDATE",
      [slotId, now.datetime]
    );
    if (!slots.length) throw new OrderError("Slot sudah ditutup atau lewat. Pilih slot lain.");

    if (!duringService(state,slots[0].slot_date,slots[0].slot_time,reserve ? settings.duration_minutes : 0))
      throw new OrderError("Waktu layanan melewati jam operasional. Pilih jam lain.");
    const marks = items.map(() => "?").join(",");
    const [menus] = await conn.execute(
      `SELECT id, name, price FROM menus WHERE is_available = 1 AND id IN (${marks}) FOR UPDATE`,
      items.map((i) => i.id)
    );
    if (menus.length !== items.length) {
      throw new OrderError("Ada menu yang baru saja habis. Periksa lagi keranjangmu.");
    }

    const byId = new Map(menus.map((m) => [m.id, m]));
    const lines = items.map((i) => {
      const m = byId.get(i.id);
      if (i.seen !== undefined && i.seen !== Number(m.price))
        throw new OrderError("Harga menu berubah. Periksa total terbaru sebelum memesan kembali.");
      return [m.id, m.name, Number(m.price), i.qty, Number(m.price) * i.qty];
    });
    const total = lines.reduce((sum, l) => sum + l[4], 0);

    const start = slots[0].slot_date + " " + slots[0].slot_time;
    if (slotStart != null && start !== slotStart) throw new OrderError("Jadwal telah berubah. Periksa jam terbaru.");
    const clock = nowJakarta().datetime;
    if (start <= clock) throw new OrderError("Jam ini sudah lewat. Pilih jam lain.");
    let end, deadline;
    if (reserve) {
      end = addMinutes(start, settings.duration_minutes);
      const rows = await allocations(conn, start, end, clock);
      if (guests > seatsLeft(settings.seat_capacity, start, end, rows))
        throw new OrderError("Kursi tidak cukup untuk rombonganmu. Pilih jam atau tanggal lain.");
      const limit = addMinutes(clock, settings.hold_minutes);
      deadline = limit < start ? limit : start;
    }

    const latest = checkoutStatus(state,nowJakarta());
    if (!latest.open) throw new OrderError(latest.message);
    const [order] = await conn.execute(
      `INSERT INTO orders (order_code, customer_id, slot_id, order_type, delivery_address, total_amount, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [makeOrderCode(now.date), customerId, slotId, type, address, total, ORDER_STATUS.MENUNGGU_PEMBAYARAN, notes]
    );
    for (const line of lines) {
      await conn.execute(
        `INSERT INTO order_items (order_id, menu_id, menu_name_snapshot, unit_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [order.insertId, ...line]
      );
    }

    if (reserve) {
      await conn.execute(
        `INSERT INTO reservations (order_id, guests, starts_at, ends_at, hold_until, arrival_deadline)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [order.insertId, guests, start, end, deadline, addMinutes(start, settings.grace_minutes)]
      );
    }
    await conn.commit();
    return { id: order.insertId, total };
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

// Hanya pesanan milik pelanggan itu sendiri.
export async function getCustomerOrder(id, customerId) {
  const rows = await query(
    `SELECT o.id, o.order_code, o.order_type, o.delivery_address, o.notes, o.total_amount, o.status,
            r.guests, r.checked_in_at, r.table_number, r.no_show_at, r.starts_at, r.ends_at, r.arrival_deadline, r.hold_until, r.confirmed_at, s.slot_date, s.slot_time, d.status AS delivery_status, k.name AS courier_name
     FROM orders o JOIN time_slots s ON s.id = o.slot_id
     LEFT JOIN reservations r ON r.order_id = o.id
     LEFT JOIN deliveries d ON d.order_id = o.id
     LEFT JOIN users k ON k.id = d.courier_id
     WHERE o.id = ? AND o.customer_id = ?`,
    [id, customerId]
  );
  if (!rows.length) return null;
  const items = await query(
    "SELECT id, menu_name_snapshot, quantity, subtotal FROM order_items WHERE order_id = ? ORDER BY id",
    [id]
  );
  return { ...rows[0], expired: holdExpired(rows[0], nowJakarta().datetime), items };
}
