import { getRestaurant } from "@/lib/services/restaurant";
import { getSession } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { listCategories } from "@/lib/services/categories";
import { listMenus } from "@/lib/services/menus";
import { nextSlot } from "@/lib/services/nextSlot";
import MenuList from "@/components/MenuList";
import Dish from "@/components/Dish";
import s from "@/components/Storefront.module.css";

export const dynamic = "force-dynamic";

export default async function Home() {
  const restaurant = await getRestaurant();
  const [user, rows, slot, categories] = await Promise.all([
    getSession(), listMenus({ onlyAvailable: true }), nextSlot(), listCategories(),
  ]);
  const menus = rows.map(({ id, name, description, price, image_key, category_id }) => ({
    id, name, description, image_key, category_id, price: Number(price),
  }));
  const canOrder = !user || user.role === ROLES.PELANGGAN;
  const { name, address, hours, phone, accent: color } = restaurant;
  return (
    <main className={s.main} style={{ "--brand": color }}>
      <div className={s.wrap}>
        <section className={s.hero} aria-label={name}>
          <div className={s.copy}>
            <div className={s.kicker}>Pre-order</div>
            <h1>Pesan sekarang,<br />pilih waktumu.</h1>
            <p>Pilih menu favoritmu, lalu tentukan waktu saat checkout.</p>
            <div className={s.slot}>
              <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>
              </svg>
              <div>{slot ? <><small>Slot terdekat</small>
                <strong>{formatDate(slot.slot_date)} · {slot.slot_time.slice(0,5)} WIB</strong></>
                : <><strong>Belum ada slot terbuka</strong><small>Silakan lihat menu dulu.</small></>}
              </div>
            </div>
          </div>
          <div className={s.art}><Dish /></div>
        </section>
        {(address || hours || phone) && <address className={s.info}>
          {hours && <span><b>Jam buka</b> {hours}</span>}
          {address && <span><b>Lokasi</b> {address}</span>}
          {phone && <span><b>Kontak</b> {phone}</span>}
        </address>}
        <MenuList categories={categories} menus={menus} canOrder={canOrder} />
      </div>
    </main>
  );
}
