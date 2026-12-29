"use client";

import { useState } from "react";
import { formatDate } from "@/lib/format";
import s from "./Dashboard.module.css";

export default function Arrival({ order: o, busy, save }) {
  const [table, setTable] = useState("");
  if (!o.guests) return null;
  const deadline = o.deadline;
  const active = !o.checkedIn && !o.noShow && o.confirmed && o.paid && !["selesai","dibatalkan"].includes(o.status);
  function send(action) {
    const absent = action === "no_show";
    const message = absent
      ? "Tandai tidak hadir dan lepaskan kursi? Pembayaran tetap tercatat. Dana tidak otomatis dikembalikan."
      : (o.late ? "Tamu terlambat. Terima selama sisa waktu reservasi?" : "Catat kedatangan tamu?") +
        (table.trim() ? " Meja " + table.trim() : " Tanpa nomor meja.");
    if (window.confirm(o.code + " · " + o.customer + " · " + o.guests + " tamu\n" + message))
      save(o, { action, code: o.code, table: absent ? "" : table.trim(), accept_late: o.late });
  }
  return <div className={s.booking}>
    <strong>{o.guests} tamu</strong>
    {o.checkedIn && <> · Hadir {o.checkedIn.slice(11,16)} WIB{ o.table && <> · Meja {o.table}</>}</>}
    {o.noShow && " · Tidak hadir"}
    {active && <>
      <div>Batas kedatangan {formatDate(deadline.slice(0,10))}, {deadline.slice(11,16)} WIB</div>
      {o.early && <div>Check-in dibuka saat jadwal dimulai.</div>}
      {o.late && <div className="fw-bold">Batas toleransi terlewati</div>}
      {o.ended && <div>Durasi reservasi sudah berakhir.</div>}
      {!o.early && !o.ended && <details>
        <summary>Check-in tamu</summary>
        <p className="mb-2">Cocokkan kode {o.code} dan nama {o.customer} dengan bukti pelanggan.</p>
        <label className="w-100">Nomor meja (opsional)
          <input maxLength={30} className="form-control mt-1" value={table} disabled={busy}
            onChange={e => setTable(e.target.value)} placeholder="Contoh A-05" />
        </label>
        <button type="button" className="btn btn-success w-100 mt-2" disabled={busy}
          onClick={() => send("check_in")}>{o.late ? "Terima tamu terlambat" : "Catat kedatangan"}</button>
      </details>}
      {o.late && <button type="button" className="btn btn-outline-danger btn-sm mt-2" disabled={busy}
        onClick={() => send("no_show")}>Tandai tidak hadir</button>}
    </>}
  </div>;
}
