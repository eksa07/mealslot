"use client";

import Link from "next/link";
import { clearCart, setQty, useCart } from "@/lib/cart";
import { formatRupiah } from "@/lib/format";
import QtyStepper from "./QtyStepper";
import MenuPhoto from "./MenuPhoto";
import s from "./Shop.module.css";

export default function CartView({ menus, open }) {
  const { items, ready } = useCart();
  if (!ready) return <p>Memuat keranjang…</p>;
  if (!items.length) return <section className={s.panel}>
    <h2 className="h5">Keranjang masih kosong</h2>
    <Link className={s.extra} href="/">Pilih menu</Link>
  </section>;

  const byId = new Map(menus.map(m => [m.id, m]));
  const rows = items.map(i => ({ name: "Menu sudah dihapus", ...byId.get(i.id), ...i }));
  const available = rows.filter(r => r.available);
  const total = available.reduce((n, r) => n + r.price * r.qty, 0);
  const count = available.reduce((n, r) => n + r.qty, 0);
  const missing = rows.filter(r => !r.available);

  return <div className={s.layout}>
    <section className={s.panel}>
      <h2>Menu pilihanmu</h2>
      {rows.map(r => <article key={r.id} className={s.product}>
        <MenuPhoto imageKey={r.image_key} name={r.name} compact/>
        <div>
          <div className={s.line}>
            <strong>{r.available ? r.name : <s>{r.name}</s>}</strong>
            {r.available && <b>{formatRupiah(r.price * r.qty)}</b>}
          </div>
          <small>{r.available ? formatRupiah(r.price) + " per item" : "Tidak tersedia. Tidak masuk total."}</small>
          <div className={s.line}>
            {r.available && <QtyStepper id={r.id} name={r.name} qty={r.qty}/>}
            <button className="btn btn-link text-danger" aria-label={`Hapus ${r.name}`} onClick={() => setQty(r.id, 0)}>Hapus</button>
          </div>
        </div>
      </article>)}
      <Link href="/" className={s.extra}>+ Tambah menu lain</Link>
    </section>
    <aside className={s.summary}>
      <h2>Ringkasan pesanan</h2>
      <p className={s.muted}>{count} item tersedia</p>
      {!!missing.length && <button className="btn btn-outline-danger mb-3" onClick={() => missing.forEach(m => setQty(m.id,0))}>Hapus semua yang tidak tersedia</button>}
      <div className={s.total} aria-live="polite"><span>Total</span>{formatRupiah(total)}</div>
      {!!count && open && <Link href="/keranjang/checkout" className={s.cta}>Checkout</Link>}
      <button className="btn btn-link text-secondary w-100 mt-2" onClick={() => {
        if (window.confirm("Kosongkan seluruh keranjang?")) clearCart();
      }}>Kosongkan keranjang</button>
    </aside>
  </div>;
}
