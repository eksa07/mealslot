"use client";

import shop from "./Shop.module.css";
import MenuPhoto from "./MenuPhoto";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { setQty, useCart } from "@/lib/cart";
import { formatRupiah } from "@/lib/format";
import QtyStepper from "./QtyStepper";
import s from "./Storefront.module.css";

export default function MenuList({ menus, canOrder, categories }) {
  const [filter, setFilter] = useState("all");
  const { items } = useCart();
  const [search, setSearch] = useState("");
  const router = useRouter();
  // Perbarui slot dan ketersediaan tanpa menghapus pencarian atau keranjang.
  useEffect(() => {
    const refresh = () => { if (!document.hidden) router.refresh(); };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router]);

  const qty = new Map(items.map((item) => [item.id, item.qty]));
  const chosen = menus.filter((m) => qty.has(m.id));
  const count = chosen.reduce((sum, m) => sum + qty.get(m.id), 0);
  const total = chosen.reduce((sum, m) => sum + qty.get(m.id) * m.price, 0);
  const missing = items.length > chosen.length;
  const used = new Set(menus.map(m => m.category_id));
  const choices = categories.filter(c => used.has(c.id));
  if (used.has(null)) choices.push({ id: null, name: "Tanpa kategori" });
  const selected = choices.some(c => c.id === filter) ? filter : "all";
  const words = search.toLowerCase().trim().split(/\s+/);
  const visible = menus.filter(m => (selected === "all" || selected === m.category_id) &&
    words.every(word => m.name.toLowerCase().includes(word)));

  return (
    <section aria-labelledby="menu-title">
      <div className={s.tools}>
        <h2 id="menu-title">Daftar menu <span>{visible.length}</span></h2>
        {!!menus.length && <label className={s.search}>
          <svg width="21" height="21" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none">
            <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
          </svg>
          <input type="search" placeholder="Cari menu" aria-label="Cari menu" value={search}
            onChange={(event) => setSearch(event.target.value)} />
        </label>}
      </div>
      {choices.length > 0 && (choices.length > 1 || choices[0].id !== null) &&
        <div className={shop.chips} role="group" aria-label="Filter kategori">
          {[{ id: "all", name: "Semua" }, ...choices].map(c =>
            <button key={c.id ?? "none"} aria-pressed={selected === c.id} onClick={() => setFilter(c.id)}>{c.name}</button>
          )}
        </div>}
      {!visible.length && <p className={s.empty} role="status">
        {menus.length ? <>Menu tidak ditemukan. <button onClick={() => { setFilter("all"); setSearch(""); }}>Tampilkan semua</button></>
          : "Belum ada menu yang tersedia."}
      </p>}
      <ul className={s.grid}>
        {visible.map(({ id, name, description, price, image_key }) => (
          <li className={s.card} key={id}>
            <MenuPhoto imageKey={image_key} name={name} />
            <h3>{name}</h3>
            {description && <p>{description}</p>}
            <div className={s.buy}>
              <strong>{formatRupiah(price)}</strong>
              {canOrder && (qty.has(id) ?
                <QtyStepper id={id} name={name} qty={qty.get(id)} /> :
                <button type="button" aria-label={`Tambah ${name}`} className={s.add} onClick={() => setQty(id, 1)}>
                  <span aria-hidden="true">+</span> Tambah
                </button>)}
            </div>
          </li>
        ))}
      </ul>
      {canOrder && items.length > 0 && <div className={s.dock}>
        <Link href="/keranjang">
          <span aria-live="polite">{missing ? "Cek menu yang tidak tersedia" : `${count} item · ${formatRupiah(total)}`}</span>
          <b>Lihat keranjang →</b>
        </Link>
      </div>}
    </section>
  );
}
