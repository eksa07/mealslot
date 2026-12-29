"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import s from "./Shop.module.css";

export default function CategoryEditor({ categories, onSaved, disabled }) {
  const [name, setName] = useState("");
  const [id, setId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef(null);
  const router = useRouter();

  function edit(category) {
    setId(category?.id ?? null);
    setName(category?.name ?? "");
    setMessage("");
    input.current.focus();
  }

  async function send(method, categoryId) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/categories", {
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: categoryId, name }),
      });
      const result = await response.json();
      if (!response.ok) return setMessage(result.message || "Kategori gagal disimpan.");
      onSaved(result.categories);
      if (method !== "DELETE" || categoryId === id) edit(null);
      setMessage(method === "DELETE" ? "Kategori dihapus. Semua menu tetap tersimpan." : "Kategori tersimpan.");
      router.refresh();
    } catch {
      setMessage("Periksa koneksi dan muat ulang daftar kategori.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className={s.panel}>
      <summary className="fw-bold">Kelola kategori ({categories.length})</summary>
      <fieldset disabled={busy || disabled}>
        <form className={s.line} onSubmit={e => { e.preventDefault(); send(id ? "PUT" : "POST", id); }}>
          <input className="form-control" style={{ flex: "1 1 175px" }} required maxLength={100} ref={input}
            aria-label="Nama kategori" placeholder="Contoh: Minuman" value={name} onChange={e => setName(e.target.value)} />
          <button className="btn btn-success" disabled={!name.trim()}>{id ? "Simpan kategori" : "Tambah kategori"}</button>
          {id && <button type="button" className="btn btn-light" onClick={() => edit(null)}>Batal</button>}
        </form>
        <small role="status">{message}</small>
        {categories.map(c => <div key={c.id} className={s.line}>
          <strong style={{ flex: "1 1 130px" }}>{c.name}</strong>
          <button className="btn btn-outline-secondary" onClick={() => edit(c)}>Ubah nama</button>
          <button className="btn btn-outline-danger" onClick={() => {
            if (window.confirm(`Hapus kategori "${c.name}"? Menunya tetap ada tanpa kategori.`)) send("DELETE", c.id);
          }}>Hapus kategori</button>
        </div>)}
      </fieldset>
    </details>
  );
}
