import { openingInfo } from "@/lib/services/nextSlot";
import AutoRefresh from "@/components/AutoRefresh";
import s from "@/components/Shop.module.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getRestaurant } from "@/lib/services/restaurant";
import { getSession } from "@/lib/auth";
import { ROLES, ROLE_HOME } from "@/lib/constants";
import { listMenus } from "@/lib/services/menus";
import CartView from "@/components/CartView";

export const dynamic = "force-dynamic";

// Publik: keranjang boleh diisi tanpa login. Pemilik dan kurir tidak memesan.
export default async function CartPage() {
  const restaurant = await getRestaurant();
  const user = await getSession();
  if (user && user.role !== ROLES.PELANGGAN) redirect(ROLE_HOME[user.role]);

  // Menu habis ikut dikirim supaya namanya tetap tampil di keranjang
  const [rows,status] = await Promise.all([listMenus(),openingInfo()]);
  const menus = rows.map((m) => ({
    id: m.id, name: m.name, price: Number(m.price), image_key: m.image_key, available: Boolean(m.is_available),
  }));

  return (
    <main className={s.page} style={{ "--accent": restaurant.accent }}><div className={s.wrap}>
      <Link href="/" className={s.back}>← Daftar menu</Link>
      <h1 className="h3 mb-3">Keranjang</h1>
      <AutoRefresh key={status.refresh} seconds={status.refresh}/>
      <div className={status.open?"small mb-3":"alert alert-warning"} role="status">{status.message}</div>
      <CartView menus={menus} open={status.open} />
    </div></main>
  );
}
