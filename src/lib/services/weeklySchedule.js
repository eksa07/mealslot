import { pool, query } from "@/lib/db";
import { nowJakarta } from "@/lib/time";
import { activePause, checkoutStatus, validClock, choices, plusDays, weekday, windowDays, problem } from "@/lib/serviceHours";

// Dibuat saat pemilik pertama kali memilih jadwal mingguan. Instalasi lama tetap manual.
const createTable = `CREATE TABLE IF NOT EXISTS service_schedule (
  id TINYINT UNSIGNED PRIMARY KEY,
  pattern_json TEXT NOT NULL,
  through_date DATE NOT NULL,
  revision INT UNSIGNED NOT NULL DEFAULT 1
) ENGINE=InnoDB`;

export class ScheduleError extends Error {}
function unpack(row) {
  if (!row) return null;
  const data = JSON.parse(row.pattern_json);
  // Kompatibilitas 24B. Jam terakhir lama menjadi batas eksklusif checkout.
  if (data.rule?.last && !data.rule.close) {
    const {days,start,last} = data.rule;
    if (last<=start) return null;
    data.rule = {days,start,close:last};
    data.legacy = true;
  }
  if (problem(data.rule)) throw new ScheduleError("Jadwal tersimpan tidak valid.");
  return { ...data, through:row.through_date, revision:row.revision };
}

export async function scheduleState(conn) {
  try {
    if (conn) {
      const [[row]] = await conn.query("SELECT * FROM service_schedule WHERE id=1 LOCK IN SHARE MODE");
      return unpack(row);
    }
    return unpack((await query("SELECT * FROM service_schedule WHERE id=1"))[0]);
  } catch (err) {
    if (err.code === "ER_NO_SUCH_TABLE") return null;
    throw err;
  }
}

async function writeRange(conn, state, from, to, now, extend) {
  const [rows] = await conn.execute(
    "SELECT id,slot_date,slot_time,is_open FROM time_slots WHERE slot_date BETWEEN ? AND ? ORDER BY id FOR UPDATE",
    [from,to]);
  // Saat memperpanjang jadwal, hormati tanggal yang sudah disiapkan secara manual.
  const occupied = new Set(rows.map(r=>r.slot_date));
  const wanted = new Set();
  const times = choices(state.rule);
  for (let date=from; date<=to; date=plusDays(date,1)) {
    if (extend && occupied.has(date)) continue;
    if (!state.rule.days.includes(weekday(date)) || state.holidays.includes(date)) continue;
    for (const t of times) {
      const key = date+" "+t+":00";
      if (key > now) wanted.add(key);
    }
  }
  const open = [], close = [];
  for (const r of rows) {
    const key = r.slot_date+" "+r.slot_time;
    if (key <= now || extend) continue;
    // ID dan jam pesanan tidak pernah digeser. Tutup hanya untuk pesanan baru.
    const active = wanted.delete(key);
    if (active !== Boolean(r.is_open)) (active ? open : close).push(r.id);
  }
  for (const ids of [open,close]) {
    if (ids.length) await conn.query("UPDATE time_slots SET is_open=? WHERE id IN (?)",[Number(ids===open),ids]);
  }
  if (wanted.size) await conn.query("INSERT INTO time_slots (slot_date,slot_time) VALUES ?",
    [[...wanted].map(pair=>pair.split(" "))]);
}

function requestedPause(input,now) {
  const reason = input.reason ?? "";
  if (typeof reason !== "string" || reason.length>120)
    throw new ScheduleError("Pesan untuk pelanggan maksimal 120 karakter.");
  let until = null;
  if (input.duration==="custom") {
    if (!validClock(input.until) || input.until<=now.datetime.slice(11,16))
      throw new ScheduleError("Pilih waktu setelah sekarang, hari ini dalam WIB.");
    until = now.date+" "+input.until+":00";
  } else if ([15,30,60].includes(input.duration)) {
    const start=Date.parse(now.datetime.replace(" ","T")+"Z");
    until=new Date(start+input.duration*60000).toISOString().slice(0,19).replace("T"," ");
  } else if (input.duration!=="manual") {
    throw new ScheduleError("Pilih lama jeda.");
  }
  return {until,reason:reason.trim().replace(/\s+/g," ")};
}

async function change(input) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    // Satu baris mengunci perubahan pola dan perpanjangan serentak.
    const [[row]] = await conn.query("SELECT * FROM service_schedule WHERE id=1 FOR UPDATE");
    const state = unpack(row);
    const {date:today,datetime} = nowJakarta();
    const end = plusDays(today,windowDays-1);
    if (!input && (!state || state.through>=end)) {
      await conn.commit();
      return state;
    }
    if (input && (input.revision !== (state?.revision ?? 0) || input.today !== today))
      throw new ScheduleError("Jadwal atau tanggal sudah berubah. Muat ulang halaman lebih dulu.");
    if (input?.action==="stop" && state) {
      await conn.execute("DELETE FROM service_schedule WHERE id=1");
      await conn.commit();
      return null;
    }
    const now={date:today,datetime};
    const pause=activePause(state,now);
    const next = { pause, rule:state?.rule, holidays:(state?.holidays ?? []).filter(d=>d>=today) };
    let from=today, to=end, write=true;
    if (input?.action==="pause" || input?.action==="resume") {
      if (!state) throw new ScheduleError("Atur jadwal layanan terlebih dahulu.");
      if (input.action==="pause" && !checkoutStatus(state,now).open)
        throw new ScheduleError("Checkout sedang tidak aktif. Muat ulang dashboard.");
      if (input.action==="resume" && !pause)
        throw new ScheduleError("Jeda sudah berakhir. Muat ulang dashboard.");
      next.pause=input.action==="pause" ? requestedPause(input,now) : null;
      write=false;
    } else if (!input) {
      from = state.through<today ? today : plusDays(state.through,1);
    } else if (input.action==="save") {
      const {days,start,close,rest}=input.rule;
      next.rule = {days,start,close,rest:rest ? {start:rest.start,end:rest.end} : null};
      // Ubah hanya filter istirahat tanpa membuka kembali jam manual.
      const old=state?.rule;
      if (old && !state.legacy && old.start===start && old.close===close &&
          days.length===old.days.length && days.every(d=>old.days.includes(d))) write=false;
    } else {
      if (!state || typeof input.date !== "string" ||
          !Array.from({length:windowDays},(_,i)=>plusDays(today,i)).includes(input.date))
        throw new ScheduleError("Pilih tanggal dalam dua minggu ke depan.");
      from = to = input.date;
      next.holidays = next.holidays.filter(d=>d!==from);
      if (input.action==="close") next.holidays.push(from);
    }
    if (write) await writeRange(conn,next,from,to,datetime,!input);
    const through = write && (!input || input.action==="save") ? end : state.through;
    const revision = (state?.revision ?? 0)+1;
    if (row) await conn.execute("UPDATE service_schedule SET pattern_json=?,through_date=?,revision=? WHERE id=1",
      [JSON.stringify(next),through,revision]);
    else await conn.execute("INSERT INTO service_schedule(id,pattern_json,through_date) VALUES (1,?,?)",
      [JSON.stringify(next),through]);
    await conn.commit();
    return {...next, through, revision};
  } catch(error) {
    await conn.rollback().catch(()=>{});
    throw error;
  } finally { conn.release(); }
}

export async function setSchedule(input) {
  if (!["save","close","restore","stop","pause","resume"].includes(input?.action)) throw new ScheduleError("Pilih tindakan jadwal.");
  if (input.action==="save") {
    const message = problem(input.rule);
    if (message) throw new ScheduleError(message);
    if (!input.revision) await pool.query(createTable);
  }
  return change(input);
}

// Perpanjang pada akses pertama hari itu, tanpa cron. Hari yang lewat tidak diisi ulang.
export async function ensureSchedule() {
  const state = await scheduleState();
  if (!state || state.through >= plusDays(nowJakarta().date,windowDays-1)) return state;
  return change(null);
}
