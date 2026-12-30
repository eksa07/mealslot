import Dish from "./Dish";
import { accent } from "@/lib/restaurantOptions";
import s from "./StoreBanner.module.css";

export default function StoreBanner({ banner, brand, status, name, preview = false }) {
  const custom = banner.mode === "custom";
  const compact = banner.mode === "compact";
  const photo = custom && banner.photo;
  const title = custom ? (banner.title.trim() || "Judul banner") : status.open
    ? <>Pesan sekarang,<br />pilih waktumu.</> : <>Lihat menu,<br />siapkan pesanan.</>;
  const badge = custom ? banner.badge.trim() : "Pre-order";
  const description = custom ? banner.description.trim() : status.open
    ? "Pilih menu favoritmu, lalu tentukan waktu saat checkout."
    : "Kamu tetap bisa menambahkan menu ke keranjang.";
  const background = custom && banner.color ? accent(banner.color) : "color-mix(in srgb, " + brand + " 42%, #102c24)";
  const Heading = preview ? "h3" : "h1";
  return (
    <section className={s.shell} aria-label={preview ? "Pratinjau banner" : name}>
      <div className={compact ? s.compact : s.hero} style={{ background }}>
        <div className={s.copy}>
          {compact ? <Heading className="visually-hidden">{name}</Heading> : <>
            {badge && <div className={s.badge}>{badge}</div>}
            <Heading className={s.title}>{title}</Heading>
            {description && <p>{description}</p>}
          </>}
          <div className={s.status}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="12" cy="12" r="9.5"/><path d="M12 6v6l4 2"/>
            </svg>
            <strong>{status.message}</strong>
          </div>
        </div>
        {!compact && (photo ? <div className={s.photo}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo} alt="" />
        </div> : <div className={s.art}><Dish /></div>)}
      </div>
    </section>
  );
}
