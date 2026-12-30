import { withCapacity } from "@/lib/services/reservations";
import { openingInfo } from "@/lib/services/nextSlot";
import AutoRefresh from "@/components/AutoRefresh";
import { duringService } from "@/lib/serviceHours";
import { scheduleState } from "@/lib/services/weeklySchedule";
import s from "@/components/Shop.module.css";
import Link from "next/link";
import { requirePageRole } from "@/lib/auth";
import { getRestaurant } from "@/lib/services/restaurant";
import { ROLES } from "@/lib/constants";
import { listMenus } from "@/lib/services/menus";
import { listSlots } from "@/lib/services/slots";
import CheckoutForm from "@/components/CheckoutForm";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const customer = await requirePageRole([ROLES.PELANGGAN], "/keranjang/checkout");
  const restaurant = await getRestaurant();

  const status = await openingInfo();
  if (!status.open) return (
    <main className={s.page} style={{ "--accent":restaurant.accent }}>
      <AutoRefresh key={status.refresh} seconds={status.refresh}/>
      <div className={s.wrap}>
        <Link href="/keranjang" className={s.back}>← Keranjang</Link>
        <section className={s.panel}>
          <h1 className="h4">Checkout belum tersedia</h1>
          <p role="status">{status.message}</p>
          <p>Isi keranjangmu tetap tersimpan di perangkat ini.</p>
        </section>
      </div>
    </main>
  );
  const state = await scheduleState();
  const menus = (await listMenus()).map((m) => ({
    id: m.id, name: m.name, price: Number(m.price), image_key: m.image_key, available: Boolean(m.is_available),
  }));
  const slots = (await listSlots({ onlyOpenUpcoming: true })).map((s) => ({
    fitsReservation: duringService(state,s.slot_date,s.slot_time,restaurant.reservation.duration_minutes),
    id: s.id, date: s.slot_date, start: s.slot_date + " " + s.slot_time, time: s.slot_time.slice(0, 5), label: s.label,
  }));

  return (
    <main className={s.page} style={{ "--accent": restaurant.accent }}><div className={s.wrap}>
      <Link href="/keranjang" className={s.back}>← Keranjang</Link>
      <h1 className="h3 mb-3">Checkout</h1>
      <AutoRefresh key={status.refresh} seconds={status.refresh}/>
      <p>{status.message}</p>
      <CheckoutForm customer={customer.name} enabled={restaurant.enabled} menus={menus} slots={await withCapacity(slots, restaurant.reservation)} policy={restaurant.reservation} color={restaurant.accent} />
    </div></main>
  );
}
