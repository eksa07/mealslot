import s from "@/components/Dashboard.module.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requirePageRole } from "@/lib/auth";
import { ROLES, ORDER_STATUS, ORDER_TYPE, ORDER_TYPE_LABEL, PAYMENT_STATUS, statusLabel } from "@/lib/constants";
import { getCustomerOrder } from "@/lib/services/orders";
import { getLatestPayment } from "@/lib/services/payments";
import { getRestaurant } from "@/lib/services/restaurant";
import { isFinished } from "@/lib/orderFlow";
import { badgeClass } from "@/lib/orderView";
import { formatDate, formatRupiah } from "@/lib/format";
import PaymentPanel from "@/components/PaymentPanel";
import OrderProgress from "@/components/OrderProgress";
import AutoRefresh from "@/components/AutoRefresh";

export const dynamic = "force-dynamic";

// Petunjuk untuk pelanggan sesuai jenis pesanan
function hint(type) {
  if (type === ORDER_TYPE.DINE_IN) return "Datang pada jam yang dipilih dan sebutkan kode pesanan ke restoran.";
  if (type === ORDER_TYPE.DELIVERY) return "Pesanan akan diantar ke alamat di atas pada slot yang dipilih.";
  return "Tunjukkan kode pesanan saat mengambil pesanan pada jam yang dipilih.";
}

export default async function OrderPage({ params }) {
  const { id } = await params;
  const user = await requirePageRole([ROLES.PELANGGAN], `/pesanan/${encodeURIComponent(id)}`);
  const restaurant = await getRestaurant();
  const order = await getCustomerOrder(Number(id) || 0, user.id);
  if (!order) notFound();

  const payment = await getLatestPayment(order.id);
  const isPaid = payment?.status === PAYMENT_STATUS.PAID;
  const waiting = order.status === ORDER_STATUS.MENUNGGU_PEMBAYARAN;
  const cancelled = order.status === ORDER_STATUS.DIBATALKAN;
  const finished = order.expired || isFinished(order.status);
  // Status pesanan baru berubah saat pemilik memprosesnya, jadi beri keterangan setelah paid
  const label = order.no_show_at ? "Tidak hadir" : order.expired ? "Waktu reservasi habis" : waiting && isPaid ? "Sudah dibayar, menunggu diproses" : statusLabel(order.status, order.order_type);

  return (
    <main className={s.page} style={{ "--tone": restaurant.accent }}><div className={s.narrow}>
      {/* Selama pesanan berjalan, status dimuat ulang otomatis */}
      {!finished && (order.guests || !waiting || isPaid) && <AutoRefresh seconds={15} />}

      <Link href="/pesanan" className="btn btn-outline-secondary btn-sm mb-3">Pesanan saya</Link>
      <span className={s.over}>Kode pesanan</span>
      <h1 className="mb-2" style={{fontSize:"clamp(20px, 6vw, 30px)"}}>{order.order_code}</h1>
      <p className="mb-1"><span className={`badge ${badgeClass(order.status, isPaid)}`}>{label}</span></p>
      <p className="mb-1">{ORDER_TYPE_LABEL[order.order_type]}</p>
      <p className="mb-1">{formatDate(order.slot_date)}, {order.slot_time.slice(0, 5)}</p>
      {order.notes && <div className="small text-break bg-light p-2 rounded my-2" style={{ whiteSpace: "pre-wrap" }}><strong>Catatan pelanggan</strong><br/>{order.notes}</div>}
      {order.delivery_address && <p className="mb-1 text-break">Alamat: {order.delivery_address}</p>}

      {order.courier_name && (
        <p className="mb-1">
          Kurir: {order.courier_name},{" "}
          {{ ditugaskan: "menunggu diantar", diantar: "sedang mengantar", selesai: "sudah diantar" }[order.delivery_status]}
        </p>
      )}

      {order.guests && !order.expired && !cancelled && order.confirmed_at && (
        <section className={s.ticket} aria-label="Bukti reservasi">
          <span className={s.over}>{restaurant.name} · {order.order_code}</span>
          <h2>{finished ? "Kunjungan selesai" : order.checked_in_at ? "Kedatangan tercatat" : "Reservasi terkonfirmasi"}</h2>
          <div className={s.details}>
            <div><small>Atas nama</small><strong>{user.name}</strong></div>
            <div><small>Jumlah tamu</small><strong>{order.guests} orang</strong></div>
            <div><small>Jadwal kedatangan</small><strong>{formatDate(order.slot_date)}<br/>{order.slot_time.slice(0,5)} WIB</strong></div>
            <div><small>{order.checked_in_at ? "Waktu check-in" : "Batas kedatangan"}</small>
              <strong>{formatDate((order.checked_in_at || order.arrival_deadline).slice(0,10))}<br/>
              {(order.checked_in_at || order.arrival_deadline).slice(11,16)} WIB</strong></div>
          </div>
          {order.table_number && <strong className={s.tag}>Meja {order.table_number}</strong>}
          {!order.checked_in_at && !finished && <div>Tunjukkan kode dan nama saat tiba. Meja ditentukan di restoran. Jika terlambat, hubungi restoran untuk memastikan kursi masih tersedia.</div>}
          {restaurant.address && <div className={s.muted + " mt-2"}>{restaurant.address}</div>}
        </section>
      )}
      {order.guests && !cancelled && !finished && !order.confirmed_at && (
        <div className={isPaid ? "alert alert-success mt-3" : "alert alert-warning mt-3"} role="status">
          <strong>{isPaid ? "Reservasi terkonfirmasi" : "Kursi ditahan sementara"} · {order.guests} orang</strong>
          <div>{isPaid ? "Tunjukkan kode pesanan saat tiba. Meja ditentukan di restoran." :
            <>Reservasi belum terkonfirmasi. Bayar sebelum {formatDate(order.hold_until.slice(0, 10))} pukul <b>{order.hold_until.slice(11)} WIB</b>.</>}</div>
        </div>
      )}
      {order.expired ? (
        <div className="alert alert-secondary mt-3">Kursi sudah dilepas. <Link href="/">Pesan lagi</Link></div>
      ) : cancelled ? (
        <div className="alert alert-danger mt-3">
          {order.no_show_at ? "Restoran mencatat tamu tidak hadir. Kursi sudah dilepas." : "Pesanan ini dibatalkan oleh restoran."}
          {isPaid && " Pembayaran tetap tercatat. Hubungi restoran untuk tindak lanjut."}
          {restaurant.phone && <> Hubungi {restaurant.phone} untuk informasi.</>}
        </div>
      ) : (
        <>
          <OrderProgress orderType={order.order_type} status={order.status} isPaid={isPaid} />
          {!finished && !order.guests && <p className="small text-secondary">{hint(order.order_type)}</p>}
        </>
      )}

      <ul className="list-group my-3">
        {order.items.map((i) => (
          <li key={i.id} className="list-group-item d-flex justify-content-between gap-3">
            <span>{i.menu_name_snapshot} ({i.quantity})</span>
            <span>{formatRupiah(i.subtotal)}</span>
          </li>
        ))}
        <li className="list-group-item d-flex justify-content-between fw-bold">
          <span>Total</span><span>{formatRupiah(order.total_amount)}</span>
        </li>
      </ul>

      {waiting && !isPaid && !order.expired && (
        <PaymentPanel orderId={order.id} lastStatus={payment?.status} color={restaurant.accent} />
      )}
      {isPaid && (
        <p className="small text-secondary text-break">Pembayaran berhasil. Referensi: {payment.reference_code}</p>
      )}
    </div></main>
  );
}
