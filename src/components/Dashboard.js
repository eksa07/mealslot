import s from "./Dashboard.module.css";
import Link from "next/link";

const paths = {
  menu: "M5 3v7q0 3 3 3t3-3V3M8 3v18M18 21V3q-4 2-4 11h4",
  slot: "M3 6h18v15H3zM3 10h18M7 3v5M17 3v5M8 15h2M14 15h2",
  kurir: "M3 16V6h11v10H8M14 9h4l3 4v3h-2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0M19 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  pengaturan: "M3 6h5m4 0h9M3 17h10m4 0h4M12 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
};

export function Board({ restaurant, eyebrow, title, action, children, narrow }) {
  return <main className={s.page} style={{ "--tone": restaurant.accent }}>
    <div className={narrow ? s.narrow : s.wrap}>
      <header className={s.header}>
        <div><span className={s.over}>{eyebrow}</span><h1>{title}</h1></div>
        {action}
      </header>
      {children}
    </div>
  </main>;
}

export function Stats({ items }) {
  return <div className={s.stats}>{items.map(([label, total]) =>
    <div key={label} className={s.stat}><strong>{total}</strong>{label}</div>)}</div>;
}

export function ToolLink({ slug, title, text }) {
  return <Link href={"/pemilik/" + slug} className={s.tool}>
    <span className={s.symbol}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"><path d={paths[slug]} /></svg></span>
    <span><strong>{title}</strong><small className={s.muted}>{text}</small></span>
    <span className={s.arrow} aria-hidden="true">→</span>
  </Link>;
}
