"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { nowJakarta } from "@/lib/time";

const HARI = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
// Urutan tampilan Senin sampai Minggu (nilai 0 = Minggu)
const URUTAN_HARI = [1, 2, 3, 4, 5, 6, 0];

const EMPTY = { slot_date: "", slot_time: "", label: "", is_open: true };
const EMPTY_GEN = {
  date_from: "",
  date_to: "",
  days: [1, 2, 3, 4, 5, 6],
  time_start: "10:00",
  time_end: "20:00",
  interval: 15,
  label: "",
};

function utcMs(str) {
  const [y, m, d] = str.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function shiftDate(str, n) {
  return new Date(utcMs(str) + n * 86400000).toISOString().slice(0, 10);
}

function formatDate(str) {
  const [y, m, d] = str.split("-").map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${HARI[wd]}, ${d} ${BULAN[m - 1]} ${y}`;
}

const hhmm = (t) => String(t).slice(0, 5);

export default function SlotManager() {
  const [slots, setSlots] = useState([]);
  const [showPast, setShowPast] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [gen, setGen] = useState(EMPTY_GEN);
  const [msg, setMsg] = useState(null); // { type, text }
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async (signal) => {
    try {
      const res = await fetch(`/api/slots${showPast ? "?semua=1" : ""}`, { cache: "no-store", signal });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Gagal memuat.");
      setSlots(data.slots);
    } catch (e) {
      if (!signal?.aborted) setMsg({ type: "danger", text: e.message });
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [showPast]);

  useEffect(() => {
    const controller = new AbortController();
    const id = setTimeout(() => load(controller.signal), 0);
    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [load]);

  async function send(url, method, body) {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Terjadi kesalahan.");
    return data;
  }

  // ----- Satu slot -----
  function change(e) {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  }

  function startEdit(s) {
    setEditId(s.id);
    setForm({ slot_date: s.slot_date, slot_time: hhmm(s.slot_time), label: s.label || "", is_open: !!s.is_open });
    setMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditId(null);
    setForm(EMPTY);
  }

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      if (editId) {
        await send(`/api/slots/${editId}`, "PUT", form);
        setMsg({ type: "success", text: "Slot diperbarui." });
      } else {
        await send("/api/slots", "POST", form);
        setMsg({ type: "success", text: "Slot ditambahkan." });
      }
      cancelEdit();
      await load();
    } catch (e) {
      setMsg({ type: "danger", text: e.message });
    } finally {
      setSaving(false);
    }
  }

  async function toggle(s) {
    setMsg(null);
    try {
      await send(`/api/slots/${s.id}`, "PUT", {
        slot_date: s.slot_date,
        slot_time: hhmm(s.slot_time),
        label: s.label || "",
        is_open: !s.is_open,
      });
      await load();
    } catch (e) {
      setMsg({ type: "danger", text: e.message });
    }
  }

  async function remove(s) {
    if (!window.confirm(`Hapus slot ${s.slot_date} ${hhmm(s.slot_time)}?`)) return;
    setMsg(null);
    try {
      await send(`/api/slots/${s.id}`, "DELETE");
      setMsg({ type: "success", text: "Slot dihapus." });
      await load();
    } catch (e) {
      setMsg({ type: "danger", text: e.message });
    }
  }

  // ----- Slot massal -----
  function changeGen(e) {
    const { name, value } = e.target;
    setGen((g) => ({ ...g, [name]: value }));
  }

  function toggleDay(d) {
    setGen((g) => ({
      ...g,
      days: g.days.includes(d) ? g.days.filter((x) => x !== d) : [...g.days, d],
    }));
  }

  function pickNext7Days() {
    const today = nowJakarta().date;
    setGen((g) => ({ ...g, date_from: today, date_to: shiftDate(today, 6) }));
  }

  function pickNextWeek() {
    const today = nowJakarta().date;
    const wd = new Date(utcMs(today)).getUTCDay();
    const toMonday = wd === 0 ? 1 : 8 - wd; // hari sampai Senin berikutnya
    const monday = shiftDate(today, toMonday);
    setGen((g) => ({ ...g, date_from: monday, date_to: shiftDate(monday, 6) }));
  }

  async function submitGen(e) {
    e.preventDefault();
    setGenerating(true);
    setMsg(null);
    try {
      const res = await send("/api/slots/generate", "POST", {
        ...gen,
        interval: Number(gen.interval),
      });
      setMsg({
        type: res.created > 0 ? "success" : "warning",
        text: `${res.created} slot dibuat, ${res.skipped} dilewati karena sudah ada.`,
      });
      await load();
    } catch (e) {
      setMsg({ type: "danger", text: e.message });
    } finally {
      setGenerating(false);
    }
  }

  // ----- Aksi per tanggal -----
  async function dayAction(date, action) {
    if (action === "delete_empty") {
      const ok = window.confirm(
        `Hapus semua slot tanggal ${formatDate(date)} yang belum punya pesanan? Slot yang sudah punya pesanan tetap ada.`
      );
      if (!ok) return;
    }
    setMsg(null);
    try {
      const res = await send("/api/slots/day", "POST", { date, action });
      let text = `${res.affected} slot diproses.`;
      if (action === "delete_empty" && res.remaining > 0) {
        text += ` ${res.remaining} slot dipertahankan karena sudah punya pesanan (tutup saja).`;
      }
      setMsg({ type: "success", text });
      await load();
    } catch (e) {
      setMsg({ type: "danger", text: e.message });
    }
  }

  const groups = useMemo(() => {
    const map = new Map();
    for (const s of slots) {
      if (!map.has(s.slot_date)) map.set(s.slot_date, []);
      map.get(s.slot_date).push(s);
    }
    return [...map.entries()];
  }, [slots]);

  return (
    <div>
      {msg && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      {/* ===== Slot massal ===== */}
      <form onSubmit={submitGen} className="card card-body mb-4">
        <h2 className="h5">Buat Slot Massal</h2>
        <p className="text-muted small mb-3">
          Isi sekali, sistem membuat semua slot sekaligus. Slot yang sudah ada dilewati, dan tiap slot tetap bisa
          diubah atau dihapus sendiri. Slot terakhir dibuat tepat di jam tutup bila pas dengan interval.
        </p>

        <div className="mb-3 d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={pickNext7Days}>
            7 hari ke depan
          </button>
          <button type="button" className="btn btn-sm btn-outline-primary" onClick={pickNextWeek}>
            Minggu depan
          </button>
        </div>

        <div className="row g-3">
          <div className="col-md-3 col-6">
            <label className="form-label">Dari tanggal</label>
            <input type="date" name="date_from" className="form-control" value={gen.date_from} onChange={changeGen} required />
          </div>
          <div className="col-md-3 col-6">
            <label className="form-label">Sampai tanggal</label>
            <input type="date" name="date_to" className="form-control" value={gen.date_to} onChange={changeGen} required />
          </div>
          <div className="col-md-2 col-4">
            <label className="form-label">Jam buka</label>
            <input type="time" name="time_start" className="form-control" value={gen.time_start} onChange={changeGen} required />
          </div>
          <div className="col-md-2 col-4">
            <label className="form-label">Jam tutup</label>
            <input type="time" name="time_end" className="form-control" value={gen.time_end} onChange={changeGen} required />
          </div>
          <div className="col-md-2 col-4">
            <label className="form-label">Interval (menit)</label>
            <input type="number" name="interval" min="5" max="240" step="1" className="form-control" value={gen.interval} onChange={changeGen} required />
          </div>
        </div>

        <div className="mt-3">
          <div className="form-label">Hari yang aktif</div>
          <div className="d-flex flex-wrap gap-3">
            {URUTAN_HARI.map((d) => (
              <div className="form-check" key={d}>
                <input
                  type="checkbox"
                  id={`hari-${d}`}
                  className="form-check-input"
                  checked={gen.days.includes(d)}
                  onChange={() => toggleDay(d)}
                />
                <label htmlFor={`hari-${d}`} className="form-check-label">{HARI[d]}</label>
              </div>
            ))}
          </div>
        </div>

        <div className="row g-3 mt-1">
          <div className="col-md-6">
            <label className="form-label">Label (opsional)</label>
            <input type="text" name="label" maxLength={100} className="form-control" placeholder="mis. Makan siang" value={gen.label} onChange={changeGen} />
          </div>
        </div>

        <div className="mt-3">
          <button className="btn btn-primary" disabled={generating}>
            {generating ? "Membuat..." : "Buat Slot"}
          </button>
        </div>
      </form>

      {/* ===== Tambah / ubah satu slot ===== */}
      <form onSubmit={submit} className="card card-body mb-4">
        <h2 className="h5">{editId ? "Ubah Slot" : "Tambah Satu Slot"}</h2>
        <div className="row g-3">
          <div className="col-md-3">
            <label className="form-label">Tanggal</label>
            <input type="date" name="slot_date" className="form-control" value={form.slot_date} onChange={change} required />
          </div>
          <div className="col-md-2">
            <label className="form-label">Jam</label>
            <input type="time" name="slot_time" className="form-control" value={form.slot_time} onChange={change} required />
          </div>
          <div className="col-md-4">
            <label className="form-label">Label (opsional)</label>
            <input type="text" name="label" className="form-control" maxLength={100} placeholder="mis. Makan siang" value={form.label} onChange={change} />
          </div>
          <div className="col-md-3 d-flex align-items-end">
            <div className="form-check">
              <input type="checkbox" id="is_open" name="is_open" className="form-check-input" checked={form.is_open} onChange={change} />
              <label htmlFor="is_open" className="form-check-label">Terbuka</label>
            </div>
          </div>
        </div>
        <div className="mt-3">
          <button className="btn btn-primary me-2" disabled={saving}>
            {saving ? "Menyimpan..." : editId ? "Simpan Perubahan" : "Tambah"}
          </button>
          {editId && (
            <button type="button" className="btn btn-outline-secondary" onClick={cancelEdit}>
              Batal
            </button>
          )}
        </div>
      </form>

      {/* ===== Daftar slot per tanggal ===== */}
      <div className="d-flex justify-content-between align-items-center mb-2">
        <h2 className="h5 mb-0">Daftar Slot</h2>
        <div className="form-check">
          <input type="checkbox" id="showPast" className="form-check-input" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} />
          <label htmlFor="showPast" className="form-check-label">Tampilkan yang sudah lewat</label>
        </div>
      </div>

      {loading ? (
        <p className="text-muted">Memuat...</p>
      ) : groups.length === 0 ? (
        <p className="text-muted">Belum ada slot{showPast ? "" : " mulai hari ini"}.</p>
      ) : (
        groups.map(([date, list]) => {
          const openCount = list.filter((s) => s.is_open).length;
          const orderTotal = list.reduce((n, s) => n + Number(s.order_count || 0), 0);
          return (
            <details key={date} className="card mb-2">
              <summary className="card-body py-2 d-flex flex-wrap align-items-center gap-2" style={{ cursor: "pointer" }}>
                <strong className="me-2">{formatDate(date)}</strong>
                <span className="badge text-bg-light border">{list.length} slot</span>
                <span className="badge text-bg-success">{openCount} terbuka</span>
                {orderTotal > 0 && <span className="badge text-bg-primary">{orderTotal} pesanan</span>}
              </summary>

              <div className="px-3 pb-3">
                <div className="d-flex flex-wrap gap-2 mb-2">
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => dayAction(date, "close")}>Tutup semua</button>
                  <button className="btn btn-sm btn-outline-secondary" onClick={() => dayAction(date, "open")}>Buka semua</button>
                  <button className="btn btn-sm btn-outline-danger" onClick={() => dayAction(date, "delete_empty")}>Hapus yang belum ada pesanan</button>
                </div>

                <div className="table-responsive">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr><th>Jam</th><th>Label</th><th>Status</th><th>Pesanan</th><th className="text-end">Aksi</th></tr>
                    </thead>
                    <tbody>
                      {list.map((s) => (
                        <tr key={s.id}>
                          <td>{hhmm(s.slot_time)}</td>
                          <td>{s.label || "-"}</td>
                          <td>
                            <span className={`badge ${s.is_open ? "bg-success" : "bg-secondary"}`}>
                              {s.is_open ? "Terbuka" : "Tutup"}
                            </span>
                          </td>
                          <td>{s.order_count}</td>
                          <td className="text-end text-nowrap">
                            <button className="btn btn-sm btn-outline-secondary me-1" onClick={() => toggle(s)}>
                              {s.is_open ? "Tutup" : "Buka"}
                            </button>
                            <button className="btn btn-sm btn-outline-primary me-1" onClick={() => startEdit(s)}>Ubah</button>
                            <button className="btn btn-sm btn-outline-danger" onClick={() => remove(s)}>Hapus</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </details>
          );
        })
      )}
    </div>
  );
}
