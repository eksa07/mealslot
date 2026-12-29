import Link from "next/link";
import { getRestaurant } from "@/lib/services/restaurant";
import { getSession } from "@/lib/auth";
import { ROLES, ROLE_HOME } from "@/lib/constants";
import LogoutButton from "@/components/LogoutButton";
import CartLink from "@/components/CartLink";
import s from "./Storefront.module.css";

export default async function Navbar() {
  const restaurant = await getRestaurant();
  const user = await getSession();
  const customer = !user || user.role === ROLES.PELANGGAN;
  return (
    <nav className={s.nav} aria-label="Navigasi utama" style={{ "--brand": restaurant.accent }}>
      <div className={s.wrap}>
        <Link href="/" className={s.brand}>
          {restaurant.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={restaurant.logo} alt="" width="40" height="40" />
          ) : (
            <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
              <rect width="40" height="40" rx="14" fill="var(--accent)" />
              <path d="M8 20h24a12 11 0 0 1-24 0" fill="#fff9e7"/>
              <path d="M16 30h8M16 16q-3-3 0-6m6 6q-3-3 0-7" fill="none" stroke="white" strokeWidth="2.4" strokeLinecap="round"/>
            </svg>
          )}
          {restaurant.name}
        </Link>
        <div className={s.links}>
          {customer && <CartLink />}
          {user ? <>
            <Link href={customer ? "/pesanan" : ROLE_HOME[user.role]}>
              {customer ? "Pesanan saya" : "Dashboard"}
            </Link>
            <span className={s.user}>{user.name} ({user.role})</span>
            <LogoutButton />
          </> : <>
            <Link href="/login">Masuk</Link>
            <Link href="/register" className={s.primary}>Daftar</Link>
          </>}
        </div>
      </div>
    </nav>
  );
}
