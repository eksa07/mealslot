"use client";

import { MAX_QTY, setQty } from "@/lib/cart";

export default function QtyStepper({ id, name, qty }) {
  return (
    <div className="btn-group btn-group-sm" role="group" aria-label={`Jumlah ${name}`}>
      <button type="button" className="btn btn-outline-secondary px-3" aria-label="Kurangi"
        onClick={() => setQty(id, qty - 1)}>−</button>
      <span className="btn btn-outline-secondary disabled text-body">{qty}</span>
      <button type="button" className="btn btn-outline-secondary px-3" aria-label="Tambah"
        disabled={qty >= MAX_QTY} onClick={() => setQty(id, qty + 1)}>+</button>
    </div>
  );
}
