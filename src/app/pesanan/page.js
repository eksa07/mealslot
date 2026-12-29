import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { ROLES, ORDER_STATUS, ORDER_TYPE_LABEL, PAYMENT_STATUS, statusLabel } from "@/lib/constants";
import { listCustomerOrders } from "@/lib/services/orderHistory";
import { getRestaurant } from "@/lib/services/restaurant";
import { formatDate, formatRupiah } from "@/lib/format";
import AutoRefresh from "@/components/AutoRefresh";
import { Board, Stats } from "@/components/Dashboard";
import s from "@/components/Dashboard.module.css";

export const dynamic = "force-dynamic";

function needsPayment(o) {
  return !o.expired && o.status === ORDER_STATUS.MENUNGGU_PEMBAYARAN && o.payment_status !== PAYMENT_STATUS.PAID;
}

function OrderRow({ o, active }) {
  const pay = needsPayment(o);
  const label = o.no_show_at ? "Tidak hadir" : o.expired ? "Reservasi kedaluwarsa" :
    o.status === ORDER_STATUS.MENUNGGU_PEMBAYARAN && !pay ? "Lunas · Menunggu diproses" : statusLabel(o.status, o.order_type);
  return <Link href={"/pesanan/" + o.id} className={s.entry}>
    <div className={s.line}>
      <strong>{formatDate(o.slot_date)} · {o.slot_time.slice(0,5)} WIB</strong>
      <span className={pay || o.expired || o.status === ORDER_STATUS.DIBATALKAN ? s.warm : s.tag}>{label}</span>
    </div>
    <div className={s.muted}>{o.order_code} · {ORDER_TYPE_LABEL[o.order_type]}</div>
    {o.guests && <div className="mt-1">{o.guests} tamu
      {o.checked_in_at ? " · Sudah check-in" : active && o.confirmed_at ? " · Reservasi terkonfirmasi" : ""}
      {o.table_number && " · Meja " + o.table_number}</div>}
    <div className={s.line}>
      <span>{o.item_count} menu · <b>{formatRupiah(o.total_amount)}</b></span>
      <span className={s.link}>{pay ? "Bayar" : active && o.confirmed_at ? "Bukti reservasi" : "Lihat detail"} →</span>
    </div>
  </Link>;
}

export default async function OrdersPage() {
  const user = await requirePageRole([ROLES.PELANGGAN], "/pesanan");
  const [{ active, finished }, restaurant] = await Promise.all([listCustomerOrders(user.id), getRestaurant()]);
  return <Board restaurant={restaurant} title="Pesanan saya" eyebrow={user.name} narrow
    action={<Link href="/" className={s.go}>Pilih menu</Link>}>
    {active.length > 0 && <AutoRefresh seconds={20}/>}
    <Stats items={[["Aktif",active.length],["Belum bayar",active.filter(needsPayment).length],
      ["Reservasi aktif",active.filter(o => o.confirmed_at).length]]}/>
    <h2>Sedang berjalan</h2>
    {!active.length && <p className={s.empty}>Belum ada pesanan aktif. Pilih menu untuk memulai.</p>}
    {active.map(o => <OrderRow key={o.id} o={o} active />)}
    {finished.length > 0 && <section><h2>Riwayat</h2>
      {finished.map(o => <OrderRow key={o.id} o={o}/>)}</section>}
  </Board>;
}
