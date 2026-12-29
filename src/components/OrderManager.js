"use client";

import Arrival from "./Arrival";
import s from "./Dashboard.module.css";
import { useState } from "react";
import { ORDER_STATUS, ORDER_TYPE, ORDER_TYPE_LABEL, statusLabel } from "@/lib/constants";
import { nextStatus, isFinished } from "@/lib/orderFlow";
import { formatDate, formatRupiah } from "@/lib/format";
import CourierAssign from "@/components/CourierAssign";

// Tulisan pada tombol untuk menuju status berikutnya
function actionLabel(target, orderType) {
  if (target === ORDER_STATUS.DIPROSES) return "Proses";
  if (target === ORDER_STATUS.SIAP_DIAMBIL) {
    return orderType === ORDER_TYPE.DINE_IN ? "Siap disajikan" : "Siap diambil";
  }
  if (target === ORDER_STATUS.DALAM_PENGIRIMAN) return "Kirim";
  return "Selesai";
}

export default function OrderManager({ initialSlots, couriers }) {
  const [slots, setSlots] = useState(initialSlots);
  const [showAll, setShowAll] = useState(false);
  const [error, setError] = useState("");
  const [term, setTerm] = useState("");
  const [arrivals, setArrivals] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load(all) {
    const res = await fetch(`/api/orders${all ? "?semua=1" : ""}`, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Terjadi kesalahan.");
    setSlots(data.slots);
  }

  async function run(task) {
    setError("");
    setBusy(true);
    try {
      await task();
    } catch (e) {
      // TypeError = server tidak terjangkau
      setError(e instanceof TypeError ? "Tidak dapat terhubung ke server." : e.message);
    } finally {
      setBusy(false);
    }
  }

  function toggleAll(e) {
    const all = e.target.checked;
    run(async () => {
      await load(all);
      setShowAll(all);
    });
  }

  function changeStatus(order, status) {
    if (status === ORDER_STATUS.DIBATALKAN) {
      const note = order.paid ? " Pesanan ini sudah dibayar." : "";
      if (!window.confirm(`Batalkan pesanan ${order.code}?${note}`)) return;
    }
    run(async () => {
      const res = await fetch(`/api/orders/${order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json().catch(() => ({}));
      await load(showAll); // muat ulang juga saat ditolak, supaya tampilan terbaru
      if (!res.ok) throw new Error(data.message || "Terjadi kesalahan.");
    });
  }

  function assign(target, courierId) {
    run(async () => {
      const res = await fetch("/api/deliveries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...target, courier_id: courierId }),
      });
      const data = await res.json().catch(() => ({}));
      await load(showAll);
      if (!res.ok) throw new Error(data.message || "Terjadi kesalahan.");
    });
  }

  function saveArrival(order, data) {
    run(async () => {
      const res = await fetch("/api/orders/" + order.id + "/arrival", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      const result = await res.json().catch(() => ({}));
      await load(showAll);
      if (!res.ok) throw new Error(result.message || "Periksa riwayat sebelum mencoba lagi.");
    });
  }

  const search = term.trim().toLowerCase();
  const visible = slots.map(slot => ({ ...slot, orders: slot.orders.filter(o =>
    (!arrivals || (o.guests && o.paid && !o.checkedIn && !isFinished(o.status))) &&
    [o.code, o.customer, o.table].some(value => value?.toLowerCase().includes(search))
  ) })).filter(slot => slot.orders.length);
  // Hanya delivery yang sedang diproses/dikirim dan belum diantar kurir
  const assignable = (o) =>
    o.type === ORDER_TYPE.DELIVERY &&
    (o.status === ORDER_STATUS.DIPROSES || o.status === ORDER_STATUS.DALAM_PENGIRIMAN) &&
    (!o.deliveryStatus || o.deliveryStatus === "ditugaskan");

  return (
    <>
      <input type="search" aria-label="Cari pesanan" placeholder="Cari kode, nama pelanggan atau meja"
        className={"form-control " + s.search} value={term} onChange={e => setTerm(e.target.value)} />
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <label><input type="checkbox" checked={arrivals} className="form-check-input me-2"
          onChange={e => setArrivals(e.target.checked)} />Menunggu kedatangan</label>
        <div className="form-check">
          <input type="checkbox" className="form-check-input" id="semua"
            checked={showAll} onChange={toggleAll} disabled={busy} />
          <label className="form-check-label" htmlFor="semua">Sertakan riwayat</label>
        </div>
        <button type="button" className="btn btn-outline-primary btn-sm" disabled={busy}
          onClick={() => run(() => load(showAll))}>
          Muat ulang
        </button>
      </div>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {!visible.length && <p className={s.empty}>{search || arrivals ? "Tidak ada pesanan yang cocok." : "Belum ada pesanan."}</p>}

      {visible.map((slot) => (
        <section id={"slot-" + slot.id} key={slot.id} className="mb-4">
          <h2 className="h5 border-bottom pb-2">
            {formatDate(slot.date)}, {slot.time}
            {slot.label ? `, ${slot.label}` : ""}{" "}
            <span className="badge text-bg-secondary">{slot.orders.length} pesanan</span>
          </h2>

          {!search && !arrivals && slot.orders.some(assignable) && (
            <div style={{ maxWidth: 420 }}>
              <CourierAssign couriers={couriers} disabled={busy} buttonText="Tugaskan semua delivery"
                onAssign={(courierId) => assign({ slot_id: slot.id }, courierId)} />
            </div>
          )}

          <div className="row g-3">
            {slot.orders.map((o) => {
              const next = nextStatus(o.status, o.type);
              const needsArrival = next === ORDER_STATUS.SELESAI && o.guests && !o.checkedIn;
              const waitingPayment = next === ORDER_STATUS.DIPROSES && !o.paid;
              return (
                <div key={o.id} className="col-md-6 col-xl-4">
                  <div className="card h-100">
                    <div className="card-body d-flex flex-column">
                      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
                        <h3 className="h6 mb-1">{o.code}</h3>
                        <span className={`badge ${o.paid ? "text-bg-success" : "text-bg-warning"}`}>
                          {o.paid ? "Sudah dibayar" : "Belum dibayar"}
                        </span>
                      </div>
                      <div className="small text-secondary">{o.customer}, {ORDER_TYPE_LABEL[o.type]}</div>
                      <div className="fw-semibold my-1">{o.noShow ? "Tidak hadir" : o.expired ? "Reservasi kedaluwarsa" : o.paid && o.status === ORDER_STATUS.MENUNGGU_PEMBAYARAN ? "Menunggu diproses" : statusLabel(o.status, o.type)}</div>

                      <ul className="small mb-1 ps-3">
                        {o.items.map((i) => (
                          <li key={i.id}>{i.menu_name_snapshot} ({i.quantity})</li>
                        ))}
                      </ul>
                      <Arrival order={o} busy={busy} save={saveArrival} />
                      {o.notes && <div className="small text-break bg-light p-2 rounded my-2" style={{ whiteSpace: "pre-wrap" }}><strong>Catatan pelanggan</strong><br/>{o.notes}</div>}
      {o.address && <div className="small text-break">Alamat: {o.address}</div>}
                      <div className="fw-semibold mb-2">{formatRupiah(o.total)}</div>

                      {o.courier && <div className="small mb-2">Kurir: {o.courier} ({o.deliveryStatus})</div>}
                      {assignable(o) && (
                        <CourierAssign couriers={couriers} disabled={busy}
                          buttonText={o.courier ? "Ganti" : "Tugaskan"}
                          onAssign={(courierId) => assign({ order_id: o.id }, courierId)} />
                      )}

                      {!o.expired && !isFinished(o.status) && (
                        <div className="mt-auto d-flex flex-wrap gap-2">
                          <button type="button" className="btn btn-primary btn-sm"
                            disabled={busy || waitingPayment || Boolean(needsArrival)} onClick={() => changeStatus(o, next)}>
                            {needsArrival ? "Check-in dahulu" : actionLabel(next, o.type)}
                          </button>
                          <button type="button" className="btn btn-outline-danger btn-sm"
                            disabled={busy} onClick={() => changeStatus(o, ORDER_STATUS.DIBATALKAN)}>
                            Batalkan
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
