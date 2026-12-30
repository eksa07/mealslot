import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { listOrdersBySlot } from "@/lib/services/orderAdmin";
import { getRestaurant } from "@/lib/services/restaurant";
import { nowJakarta } from "@/lib/time";
import { formatDate } from "@/lib/format";
import { Board, Stats, ToolLink } from "@/components/Dashboard";
import s from "@/components/Dashboard.module.css";
import OrderPause from "@/components/OrderPause";
import { ensureSchedule } from "@/lib/services/weeklySchedule";
import AutoRefresh from "@/components/AutoRefresh";

export const dynamic = "force-dynamic";

export default async function Page() {
  await requirePageRole(["pemilik"]);
  const [restaurant, slots, schedule] = await Promise.all([getRestaurant(), listOrdersBySlot(), ensureSchedule()]);
  const now = nowJakarta();
  const today = now.date;
  const active = slots.flatMap(slot => slot.orders);
  const upcoming = slots.filter(slot => slot.date >= today && slot.orders.some(o => o.paid));
  const daily = upcoming.filter(slot => slot.date === today).flatMap(slot => slot.orders.filter(o => o.paid));
  return <Board restaurant={restaurant} title="Dashboard pemilik" eyebrow={formatDate(today) + " · WIB"}
    action={<Link href="/pemilik/pesanan" className={s.go}>Kelola pesanan →</Link>}>
    <AutoRefresh seconds={30}/>
    <OrderPause state={schedule} now={now}/>
    <Stats items={[["Pesanan aktif",active.length],["Lunas hari ini*",daily.length],
      ["Tamu ditunggu",daily.reduce((n,o) => n + (!o.checkedIn ? (o.guests || 0) : 0),0)]]}/>
    <p className={s.muted}>* Pesanan aktif yang sudah dibayar untuk jadwal hari ini. Jumlah tamu mengikuti reservasi hari ini.</p>
    <h2>Persiapan dapur</h2>
    {!upcoming.length && <p className={s.empty}>Belum ada pesanan lunas untuk jadwal hari ini atau berikutnya.</p>}
    {upcoming.slice(0,3).map(slot => {
      const paid = slot.orders.filter(o => o.paid);
      const counts = new Map();
      for (const order of paid) for (const item of order.items) {
        const name = item.menu_name_snapshot;
        counts.set(name, (counts.get(name) || 0) + Number(item.quantity));
      }
      return <Link key={slot.id} className={s.rowLink} href={"/pemilik/pesanan#slot-" + slot.id}>
        <div className={s.line}><strong>{formatDate(slot.date)} · {slot.time} WIB</strong>
          <span className={s.tag}>{paid.length} pesanan lunas</span></div>
        <div className="mt-2">{[...counts].map(([name, qty]) => qty + " × " + name).join("  ·  ")}</div>
      </Link>;
    })}
    <h2>Kelola restoran</h2>
    <div className={s.tiles}>
      <ToolLink slug="menu" title="Menu dan foto" text="Harga, kategori dan ketersediaan menu"/>
      <ToolLink slug="slot" title="Jadwal layanan" text="Atur hari dan jam yang bisa dipilih pelanggan"/>
      <ToolLink slug="kurir" title="Kurir" text="Kelola akun dan akses pengantaran"/>
      <ToolLink slug="pengaturan" title="Pengaturan restoran" text="Identitas, layanan dan kapasitas reservasi"/>
    </div>
  </Board>;
}
