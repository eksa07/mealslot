import { duringService, checkoutStatus } from "@/lib/serviceHours";
import { ensureSchedule } from "./weeklySchedule";
import { pool, query } from "@/lib/db";
import { nowJakarta } from "@/lib/time";

const MAX_RANGE_DAYS = 31; // rentang tanggal maksimal sekali buat
const MAX_SLOTS = 2000; // jumlah slot maksimal sekali buat

// ---------- Daftar ----------

// Pelanggan (onlyOpenUpcoming): hanya slot terbuka yang belum lewat (jam Jakarta).
// Pemilik: slot mulai hari ini, atau semua termasuk yang sudah lewat (includePast).
export async function listSlots({ onlyOpenUpcoming = false, includePast = false } = {}) {
  const state = await ensureSchedule();
  const now = nowJakarta();

  if (onlyOpenUpcoming) {
    if (!checkoutStatus(state,now).open) return [];
    const open = await query(
      `SELECT id, slot_date, slot_time, label, is_open
       FROM time_slots
       WHERE is_open = 1 AND TIMESTAMP(slot_date, slot_time) > ?
       ORDER BY slot_date, slot_time`,
      [now.datetime]
    );
    return open.filter(s=>duringService(state,s.slot_date,s.slot_time));
  }

  const where = includePast ? "" : "WHERE s.slot_date >= ?";
  const params = includePast ? [] : [now.date];
  return query(
    `SELECT s.id, s.slot_date, s.slot_time, s.label, s.is_open,
            (SELECT COUNT(*) FROM orders o WHERE o.slot_id = s.id) AS order_count
     FROM time_slots s
     ${where}
     ORDER BY s.slot_date, s.slot_time`,
    params
  );
}

export async function getSlot(id) {
  const rows = await query(
    "SELECT id, slot_date, slot_time, label, is_open FROM time_slots WHERE id = ?",
    [id]
  );
  return rows[0] || null;
}

// ---------- Utilitas tanggal dan jam ----------

// Cek format YYYY-MM-DD dan bahwa tanggalnya benar-benar ada (mis. 31 Feb ditolak).
export function isValidDate(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function utcMs(str) {
  const [y, m, d] = str.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDays(str, n) {
  return new Date(utcMs(str) + n * 86400000).toISOString().slice(0, 10);
}

function weekdayOf(str) {
  return new Date(utcMs(str)).getUTCDay(); // 0 = Minggu ... 6 = Sabtu
}

function daysBetween(a, b) {
  return Math.round((utcMs(b) - utcMs(a)) / 86400000);
}

function toMinutes(str) {
  const m = /^(\d{2}):(\d{2})$/.exec(str);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  return h > 23 || mi > 59 ? null : h * 60 + mi;
}

function fmtTime(min) {
  const h = String(Math.floor(min / 60)).padStart(2, "0");
  const m = String(min % 60).padStart(2, "0");
  return `${h}:${m}:00`;
}

// ---------- Satu slot ----------

export function parseSlotInput(body) {
  const date = String(body?.slot_date ?? "").trim();
  let time = String(body?.slot_time ?? "").trim();
  const label = String(body?.label ?? "").trim();

  if (!isValidDate(date)) return { error: "Tanggal tidak valid." };
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(time)) return { error: "Jam tidak valid." };
  if (time.length === 5) time += ":00";
  const [h, m] = time.split(":").map(Number);
  if (h > 23 || m > 59) return { error: "Jam tidak valid." };
  if (label.length > 100) return { error: "Label maksimal 100 karakter." };

  return {
    data: {
      slot_date: date,
      slot_time: time,
      label: label || null,
      is_open: body?.is_open === false || body?.is_open === 0 ? 0 : 1,
    },
  };
}

async function isDuplicate(date, time, exceptId = 0) {
  const rows = await query(
    "SELECT id FROM time_slots WHERE slot_date = ? AND slot_time = ? AND id <> ?",
    [date, time, exceptId]
  );
  return rows.length > 0;
}

// Mengembalikan { duplicate: true } atau { id }
export async function createSlot(d) {
  if (await isDuplicate(d.slot_date, d.slot_time)) return { duplicate: true };
  const res = await query(
    "INSERT INTO time_slots (slot_date, slot_time, label, is_open) VALUES (?, ?, ?, ?)",
    [d.slot_date, d.slot_time, d.label, d.is_open]
  );
  return { id: res.insertId };
}

// Mengembalikan { notFound } atau { duplicate } atau { ok }
export async function updateSlot(id, d) {
  const existing = await getSlot(id);
  if (!existing) return { notFound: true };
  if (await isDuplicate(d.slot_date, d.slot_time, id)) return { duplicate: true };
  // Serialize with checkout before deciding whether an existing slot may move.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[current]] = await conn.execute(
      "SELECT slot_date, slot_time FROM time_slots WHERE id = ? FOR UPDATE", [id]
    );
    if (!current) {
      await conn.rollback();
      return { notFound: true };
    }
    if (current.slot_date !== d.slot_date || current.slot_time !== d.slot_time) {
      const [used] = await conn.execute("SELECT id FROM orders WHERE slot_id = ? LIMIT 1", [id]);
      if (used.length) {
        await conn.rollback();
        return { hasOrders: true };
      }
    }
    await conn.execute(
      "UPDATE time_slots SET slot_date = ?, slot_time = ?, label = ?, is_open = ? WHERE id = ?",
      [d.slot_date, d.slot_time, d.label, d.is_open, id]
    );
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
  return { ok: true };
}

// Mengembalikan { notFound } atau { hasOrders } atau { ok }
export async function deleteSlot(id) {
  const existing = await getSlot(id);
  if (!existing) return { notFound: true };
  try {
    await query("DELETE FROM time_slots WHERE id = ?", [id]);
    return { ok: true };
  } catch (err) {
    if (err && (err.errno === 1451 || err.code === "ER_ROW_IS_REFERENCED_2")) {
      return { hasOrders: true };
    }
    throw err;
  }
}

// ---------- Slot massal ----------

export function parseGenerateInput(body) {
  const from = String(body?.date_from ?? "").trim();
  const to = String(body?.date_to ?? "").trim();
  const label = String(body?.label ?? "").trim();
  const interval = Number(body?.interval);
  const start = toMinutes(String(body?.time_start ?? "").trim());
  const end = toMinutes(String(body?.time_end ?? "").trim());

  if (!isValidDate(from) || !isValidDate(to)) {
    return { error: "Tanggal mulai dan tanggal akhir wajib diisi dengan benar." };
  }
  if (from < nowJakarta().date) {
    return { error: "Tanggal mulai tidak boleh sebelum hari ini." };
  }
  if (to < from) {
    return { error: "Tanggal akhir tidak boleh sebelum tanggal mulai." };
  }
  if (daysBetween(from, to) + 1 > MAX_RANGE_DAYS) {
    return { error: `Rentang tanggal maksimal ${MAX_RANGE_DAYS} hari sekali buat.` };
  }

  const days = Array.isArray(body?.days) ? body.days.map(Number) : [];
  if (days.length === 0 || days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) {
    return { error: "Pilih minimal satu hari yang aktif." };
  }

  if (start === null || end === null) return { error: "Jam buka dan jam tutup tidak valid." };
  if (end <= start) return { error: "Jam tutup harus setelah jam buka." };
  if (!Number.isInteger(interval) || interval < 5 || interval > 240) {
    return { error: "Interval harus bilangan bulat 5 sampai 240 menit." };
  }
  if (label.length > 100) return { error: "Label maksimal 100 karakter." };

  // Susun semua kandidat slot. Slot terakhir tepat di jam tutup bila pas dengan interval.
  const activeDays = new Set(days);
  const times = [];
  for (let t = start; t <= end; t += interval) times.push(fmtTime(t));

  const candidates = [];
  const total = daysBetween(from, to) + 1;
  for (let i = 0; i < total; i++) {
    const date = addDays(from, i);
    if (!activeDays.has(weekdayOf(date))) continue;
    for (const time of times) candidates.push({ date, time });
    if (candidates.length > MAX_SLOTS) {
      return {
        error: `Terlalu banyak slot (maksimal ${MAX_SLOTS} sekali buat). Perkecil rentang tanggal atau perbesar interval.`,
      };
    }
  }
  if (candidates.length === 0) {
    return { error: "Tidak ada tanggal yang cocok dengan hari yang dipilih." };
  }

  return {
    data: {
      from,
      to,
      candidates,
      label: label || null,
      is_open: body?.is_open === false || body?.is_open === 0 ? 0 : 1,
    },
  };
}

// Membuat banyak slot sekaligus. Slot yang sudah ada (tanggal + jam sama) dilewati.
// Mengembalikan { created, skipped }.
export async function generateSlots(d) {
  const existingRows = await query(
    "SELECT slot_date, slot_time FROM time_slots WHERE slot_date BETWEEN ? AND ?",
    [d.from, d.to]
  );
  const existing = new Set(existingRows.map((r) => `${r.slot_date} ${r.slot_time}`));
  const toCreate = d.candidates.filter((c) => !existing.has(`${c.date} ${c.time}`));

  if (toCreate.length > 0) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction(); // semua berhasil atau tidak sama sekali
      for (let i = 0; i < toCreate.length; i += 500) {
        const chunk = toCreate.slice(i, i + 500);
        const placeholders = chunk.map(() => "(?, ?, ?, ?)").join(", ");
        const params = chunk.flatMap((c) => [c.date, c.time, d.label, d.is_open]);
        await conn.execute(
          `INSERT INTO time_slots (slot_date, slot_time, label, is_open) VALUES ${placeholders}`,
          params
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  return { created: toCreate.length, skipped: d.candidates.length - toCreate.length };
}

// ---------- Aksi per tanggal ----------

const DAY_ACTIONS = ["close", "open", "delete_empty"];

export function parseDayAction(body) {
  const date = String(body?.date ?? "").trim();
  const action = String(body?.action ?? "").trim();
  if (!isValidDate(date)) return { error: "Tanggal tidak valid." };
  if (!DAY_ACTIONS.includes(action)) return { error: "Aksi tidak dikenal." };
  return { data: { date, action } };
}

// close/open: tutup atau buka semua slot pada satu tanggal.
// delete_empty: hapus slot pada tanggal itu yang belum punya pesanan (yang sudah punya tetap ada).
export async function applyDayAction({ date, action }) {
  if (action === "close" || action === "open") {
    const res = await query("UPDATE time_slots SET is_open = ? WHERE slot_date = ?", [
      action === "open" ? 1 : 0,
      date,
    ]);
    return { affected: res.affectedRows };
  }

  const res = await query(
    `DELETE FROM time_slots
     WHERE slot_date = ?
       AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.slot_id = time_slots.id)`,
    [date]
  );
  const left = await query("SELECT COUNT(*) AS n FROM time_slots WHERE slot_date = ?", [date]);
  return { affected: res.affectedRows, remaining: Number(left[0].n) };
}
