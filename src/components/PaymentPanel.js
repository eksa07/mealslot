"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PAYMENT_STATUS } from "@/lib/constants";

export default function PaymentPanel({ orderId, lastStatus, color }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const busy = sending || refreshing;

  async function pay(result) {
    setError("");
    setSending(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ result }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setError(data.message || "Terjadi kesalahan.");
      startTransition(() => router.refresh()); // ambil status terbaru dari server
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="card card-body">
      <h2 className="h6">Simulasi pembayaran</h2>
      <p className="small text-secondary">Tidak ada uang yang ditagih. Pilih hasil yang ingin dicoba.</p>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {lastStatus === PAYMENT_STATUS.FAILED && (
        <div className="alert alert-danger py-2">Pembayaran gagal. Silakan coba lagi.</div>
      )}
      {lastStatus === PAYMENT_STATUS.PENDING && (
        <div className="alert alert-warning py-2">Pembayaran masih pending. Pesanan belum akan diproses.</div>
      )}

      <div className="d-grid gap-2">
        <button type="button" className="btn text-white" style={{ backgroundColor: color }}
          disabled={busy} onClick={() => pay(PAYMENT_STATUS.PAID)}>
          {busy ? "Memproses..." : "Bayar berhasil"}
        </button>
        <button type="button" className="btn btn-outline-secondary"
          disabled={busy} onClick={() => pay(PAYMENT_STATUS.PENDING)}>Bayar pending</button>
        <button type="button" className="btn btn-outline-danger"
          disabled={busy} onClick={() => pay(PAYMENT_STATUS.FAILED)}>Bayar gagal</button>
      </div>
    </section>
  );
}
