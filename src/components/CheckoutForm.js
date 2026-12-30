"use client";

import { useState } from "react";
import s from "./Shop.module.css";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clearCart, useCart } from "@/lib/cart";
import { formatDate, formatRupiah } from "@/lib/format";
import { ORDER_TYPE } from "@/lib/constants";

import AutoRefresh from "./AutoRefresh";
import { services } from "@/lib/restaurantOptions";

export default function CheckoutForm({ enabled, menus, slots, policy, customer }) {
  const router = useRouter();
  const { items, ready } = useCart();
  const [type, setType] = useState(() => Object.values(ORDER_TYPE).find(key => enabled[key]) || "");
  const [guests, setGuests] = useState("1");
  const [date, setDate] = useState("");
  const [slotId, setSlotId] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  if (!ready) return <p className="text-secondary">Memuat...</p>;

  const menuById = new Map(menus.map((m) => [m.id, m]));
  const rows = items
    .filter((i) => menuById.get(i.id)?.available)
    .map((i) => ({ ...menuById.get(i.id), qty: i.qty }));
  const soldOut = items.filter((i) => !menuById.get(i.id)?.available);
  const total = rows.reduce((sum, r) => sum + r.price * r.qty, 0);

  if (rows.length === 0) {
    return (
      <p>
        {sending ? "Membuka pesananmu..." : <>Tidak ada menu yang bisa dipesan. <Link href="/">Pilih menu</Link></>}
      </p>
    );
  }

  const booking = enabled[type] && type === ORDER_TYPE.DINE_IN && policy.reservation_enabled;
  const offered = booking ? slots.filter(s=>s.fitsReservation) : slots;
  const dates = [...new Set(offered.map((s) => s.date))];
  const activeDate = dates.includes(date) ? date : dates[0];
  const times = offered.filter((s) => s.date === activeDate);
  const validGuests = !booking || (/^\d+$/.test(guests) && Number(guests) >= 1 && Number(guests) <= Number(policy.max_guests));
  const fits = slot => !booking || (validGuests && slot.remaining >= Number(guests));
  const validSlot = times.some(s => String(s.id) === slotId && fits(s));

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    if (!enabled[type]) return setError("Pilih layanan yang tersedia.");
    if (!validSlot || sending) return;
    setSending(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_type: type,
          guests: booking ? Number(guests) : undefined,
          notes: notes.trim(),
          slot_id: Number(slotId),
          slot_start: times.find(t => String(t.id) === slotId)?.start,
          delivery_address: type === ORDER_TYPE.DELIVERY ? address : null,
          items: rows.map((r) => ({ id: r.id, qty: r.qty, unit_price: r.price })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Terjadi kesalahan.");
        setSending(false);
        router.refresh(); // ambil ulang menu dan slot terbaru
        return;
      }
      clearCart();
      router.replace(`/pesanan/${data.order.id}`);
    } catch {
      setError("Tidak dapat terhubung ke server.");
      setSending(false);
    }
  }

  const delivery = enabled[type] && type === ORDER_TYPE.DELIVERY;
  const dine = enabled[type] && type === ORDER_TYPE.DINE_IN;
  const label = delivery ? "Pengantaran" : dine ? "Kedatangan" : "Pengambilan";

  return (
    <form className={s.layout} onSubmit={onSubmit}>
      <div>
        <section className={s.panel}>
          <fieldset disabled={sending}>
            <legend>Jenis pesanan</legend>
            {services.map(({ key, label }) => (
              <label key={key} className={s.choice}>
                <input type="radio" id={key} name="order_type" value={key}
                  disabled={!enabled[key]} checked={enabled[key] && type === key}
                  onChange={() => { setType(key); setSlotId(""); setError(""); }} />
                {enabled[key] ? label : <><s>{label}</s><small>Tidak tersedia</small></>}
              </label>
            ))}
            {!enabled[type] && <p role="status">Pilih layanan yang masih tersedia.</p>}
            {booking && <>
              <AutoRefresh seconds={20} />
              <label className="mt-3 mb-1 fw-semibold" htmlFor="guests">Jumlah tamu</label>
              <input className="form-control" id="guests" type="number" min="1" max={policy.max_guests}
                step="1" inputMode="numeric" required value={guests} aria-describedby="guest-help"
                onChange={e => { setGuests(e.target.value); setSlotId(""); setError(""); }} />
              <small id="guest-help" className={validGuests ? s.muted : "text-danger"}>
                Termasuk kamu, 1–{policy.max_guests} orang. Durasi makan {policy.duration_minutes} menit.
              </small>
              <p className="mt-2 mb-0 small">Kursi ditahan setelah pesanan dibuat. Bayar dalam {policy.hold_minutes} menit atau sebelum jam kedatangan, mana yang lebih dulu. Meja ditentukan saat tiba.</p>
            </>}
            {dine && !booking && <p className={s.muted + " mt-3 mb-0"}>Tunjukkan kode pesanan saat tiba. Tempat duduk mengikuti ketersediaan di restoran.</p>}
            {delivery && <>
              <label htmlFor="address" className="mt-3 mb-2">Alamat pengiriman</label>
              <textarea id="address" className="form-control" placeholder="Jalan, nomor rumah, kelurahan dan patokan" rows="3"
                minLength={10} maxLength={500} required value={address} onChange={e => setAddress(e.target.value)} />
            </>}
          </fieldset>
        </section>
        <section className={s.panel}>
          <h2>{enabled[type] ? label : "Jadwal"} (WIB)</h2>
          {!dates.length ? <p role="status">Belum ada jam yang tersedia untuk layanan ini. Keranjangmu tetap tersimpan.</p> :
            <div className={s.times}>
              <label>Tanggal
                <select id="date" className="form-select" value={activeDate} disabled={sending}
                  onChange={e => { setError(""); setDate(e.target.value); setSlotId(""); }}>
                  {dates.map(d => <option key={d} value={d}>{formatDate(d)}</option>)}
                </select>
              </label>
              <label>Jam
                <select id="slot" className="form-select" value={validSlot ? slotId : ""} required disabled={sending || !validGuests}
                  onChange={e => { setError(""); setSlotId(e.target.value); }}>
                  <option value="">Pilih jam</option>
                  {times.map(t => <option key={t.id} value={t.id} disabled={!fits(t)}>{t.time}{!fits(t) ? (t.remaining ? " — Kursi kurang" : " — Penuh") : ""}{t.label ? ", " + t.label : ""}</option>)}
                </select>
              </label>
            </div>}
          {booking && validGuests && dates.length > 0 && !times.some(fits) &&
            <p className="mt-2 mb-0 text-danger" role="status">Kursi tidak cukup untuk {guests} orang pada tanggal ini. Coba tanggal lain atau periksa kembali nanti.</p>}
          <label htmlFor="notes" className="mt-3 mb-2">Catatan untuk restoran (opsional)</label>
          <textarea id="notes" rows={2} className="form-control" placeholder="Contoh: Sambal dipisah, ya." maxLength={300}
            value={notes} disabled={sending} onChange={e => setNotes(e.target.value)} />
          <small>{notes.length}/300</small>
        </section>
      </div>
      <aside className={s.summary}>
        <h2>Pesanan {customer}</h2>
        {booking && validGuests && <p>Reservasi untuk <strong>{guests} orang</strong></p>}
        {rows.map(r => <div className={s.line} key={r.id}>
          <span>{r.qty} × {r.name}</span><strong>{formatRupiah(r.price * r.qty)}</strong>
        </div>)}
        {!!soldOut.length && <p className="text-danger">Tidak ikut dipesan karena tidak tersedia: {soldOut.map(i => menuById.get(i.id)?.name || "menu terhapus").join(", ")}.</p>}
        <Link className={s.back} href="/keranjang">Ubah keranjang</Link>
        <div className={s.total}><span>Total</span>{formatRupiah(total)}</div>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {dates.length > 0 && times.some(fits) && !validSlot && <p className={s.muted}>Pilih jam untuk melanjutkan.</p>}
        <button className={s.cta} type="submit" disabled={sending || !enabled[type] || !validSlot}>
          {sending ? "Memproses…" : "Buat pesanan"}
        </button>
        <small className="d-block mt-2 text-center">Pembayaran dilakukan setelah pesanan dibuat.</small>
      </aside>
    </form>
  );
}
