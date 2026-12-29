"use client";

import s from "./Dashboard.module.css";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DELIVERY_STATUS, ORDER_STATUS } from "@/lib/constants";
import { formatDate, formatRupiah } from "@/lib/format";

export default function CourierTasks({ active, done }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function advance(id, status) {
    if (status === DELIVERY_STATUS.SELESAI && !window.confirm("Pesanan sudah diterima pelanggan?")) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch(`/api/deliveries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.message || "Terjadi kesalahan.");
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setBusy(false);
    }
  }

  const card = (t) => (
    <li key={t.id} className={s.card + " d-flex flex-column"}>
      <div className={s.line}>
        <strong>{t.order_code}</strong>
        <span className={t.status === "ditugaskan" ? s.warm : s.tag}>
          {{ ditugaskan: "Menunggu diantar", diantar: "Dalam pengiriman", selesai: "Diterima" }[t.status]}</span>
      </div>
      <div className={s.over + " my-2"}>{formatDate(t.slot_date)} · {t.slot_time.slice(0, 5)} WIB</div>
      <div>{t.customer_name}</div>
      <div className="fw-semibold text-break">{t.delivery_address}</div>
      <ul className="small my-2 ps-3">
        {t.items.map((i, n) => <li key={n}>{i.name} ({i.quantity})</li>)}
      </ul>
      <div className="small mb-2">Total {formatRupiah(t.total_amount)} (sudah dibayar)</div>
      {t.status === DELIVERY_STATUS.DITUGASKAN && t.order_status !== ORDER_STATUS.DIPROSES &&
        <small className={s.muted}>Tunggu restoran memproses pesanan.</small>}
      {t.status === DELIVERY_STATUS.DITUGASKAN && (
        <button type="button" className="btn btn-primary" disabled={busy || t.order_status !== ORDER_STATUS.DIPROSES}
          onClick={() => advance(t.id, DELIVERY_STATUS.DIANTAR)}>Mulai antar</button>
      )}
      {t.status === DELIVERY_STATUS.DIANTAR && (
        <button type="button" className="btn btn-success" disabled={busy}
          onClick={() => advance(t.id, DELIVERY_STATUS.SELESAI)}>Selesai diantar</button>
      )}
    </li>
  );

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      {active.length > 0 && <h2>Jadwal pengantaran</h2>}
      {active.length === 0 && <p className={s.empty}>Belum ada tugas pengiriman.</p>}
      <ul className="list-unstyled">{active.map(card)}</ul>
      {done.length > 0 && (
        <details>
          <summary className="mb-2">Riwayat selesai ({done.length})</summary>
          <ul className="list-unstyled">{done.map(card)}</ul>
        </details>
      )}
    </>
  );
}
