import { getRestaurant } from "@/lib/services/restaurant";
import { getSession } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import AutoRefresh from "@/components/AutoRefresh";
import { listCategories } from "@/lib/services/categories";
import { listMenus } from "@/lib/services/menus";
import { openingInfo } from "@/lib/services/nextSlot";
import MenuList from "@/components/MenuList";
import StoreBanner from "@/components/StoreBanner";
import { getBanner } from "@/lib/services/banner";
import s from "@/components/Storefront.module.css";

export const dynamic = "force-dynamic";

export default async function Home() {
  const restaurant = await getRestaurant();
  const [user, rows, status, categories, banner] = await Promise.all([
    getSession(), listMenus({ onlyAvailable: true }), openingInfo(), listCategories(), getBanner(),
  ]);
  const menus = rows.map(({ id, name, description, price, image_key, category_id }) => ({
    id, name, description, image_key, category_id, price: Number(price),
  }));
  const canOrder = !user || user.role === ROLES.PELANGGAN;
  const hours = status.hours;
  const { name, address, phone, accent: color } = restaurant;
  return (
    <main className={s.main} style={{ "--brand": color }}>
      <AutoRefresh key={status.refresh} seconds={status.refresh}/>
      <div className={s.wrap}>
        <StoreBanner banner={banner} brand={color} status={status} name={name} />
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
