"use client";

import { useMemo, useSyncExternalStore } from "react";

// Keranjang disimpan di browser (localStorage), jadi bisa diisi tanpa login.
// Yang disimpan hanya id menu dan jumlah. Nama dan harga selalu dari database.
const KEY = "mealslot_cart";
const EVENT = "mealslot_cart_change";
export const MAX_QTY = 99;

let memory = "[]"; // cadangan bila localStorage diblokir

function read() {
  try {
    return window.localStorage.getItem(KEY) || "[]";
  } catch {
    return memory;
  }
}

function write(items) {
  memory = JSON.stringify(items);
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function parse(raw) {
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (i) => Number.isInteger(i?.id) && Number.isInteger(i?.qty) && i.qty > 0 && i.qty <= MAX_QTY
    );
  } catch {
    return [];
  }
}

export function getCart() {
  return parse(read());
}

// qty 0 = hapus dari keranjang
export function setQty(id, qty) {
  const items = getCart();
  const next = Math.min(Math.max(qty, 0), MAX_QTY);
  const found = items.some((i) => i.id === id);
  const updated = found
    ? items.map((i) => (i.id === id ? { id, qty: next } : i))
    : [...items, { id, qty: next }];
  write(updated.filter((i) => i.qty > 0));
}

export function clearCart() {
  write([]);
}

function subscribe(callback) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback); // perubahan dari tab lain
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

// ready = false saat keranjang belum terbaca (render di server)
export function useCart() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const items = useMemo(() => (raw === null ? [] : parse(raw)), [raw]);
  return { items, ready: raw !== null };
}
