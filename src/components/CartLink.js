"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart";

export default function CartLink() {
  const { items } = useCart();
  const count = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <Link href="/keranjang" className="btn btn-outline-light btn-sm">
      Keranjang{count > 0 && <span className="badge text-bg-light ms-1">{count}</span>}
    </Link>
  );
}
