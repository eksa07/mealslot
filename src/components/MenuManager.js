"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { formatRupiah } from "@/lib/format";
import { photoError, PHOTO_TYPES } from "@/lib/menuPhoto";
import CategoryEditor from "./CategoryEditor";
import MenuPhoto from "./MenuPhoto";
import s from "./MenuPhoto.module.css";

const EMPTY = { id: null, name: "", description: "", price: "" };

export default function MenuManager({ initialMenus, initialCategories }) {
  const [categories, setCategories] = useState(initialCategories);
  const router = useRouter();
  const [menus, setMenus] = useState(initialMenus);
  const [form, setForm] = useState(EMPTY);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef(null);
  const panel = useRef(null);
  const edit = form.id !== null;
  const original = menus.find(m => m.id === form.id);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function resetPhoto() {
    picker.current.value = "";
    setPreview("");
    setRemove(false);
  }

  function start(menu = EMPTY) {
    resetPhoto();
    setForm({ ...menu, description: menu.description || "" });
    setError("");
    setNotice("");
    if (menu.id) panel.current.scrollIntoView({ block: "start" });
  }

  function choose(e) {
    setError("");
    setNotice("");
    const file = e.target.files[0];
    if (!file) return resetPhoto();
    const message = photoError(file);
    if (message) {
      resetPhoto();
      setError(message);
      return;
    }
    setRemove(false);
    setPreview(URL.createObjectURL(file));
  }

  async function send(method, id, body, message) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const res = await fetch(id ? "/api/menus/" + id : "/api/menus", {
        method, body, headers: typeof body === "string" ? { "Content-Type": "application/json" } : {},
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || (!result.menu && !result.ok)) {
        setError(result.message || "Perubahan gagal. Periksa koneksi dan ukuran foto.");
        panel.current.scrollIntoView();
        return;
      }
      if (method === "DELETE") setMenus(rows => rows.filter(m => m.id !== id));
      else if (id) setMenus(rows => rows.map(m => m.id === id ? result.menu : m));
      else setMenus(rows => [...rows, result.menu]);
      if (body instanceof FormData || (method === "DELETE" && form.id === id)) start();
      setNotice(message);
      router.refresh();
    } catch {
      setError("Koneksi terputus. Muat ulang daftar sebelum mencoba lagi.");
    } finally {
      setBusy(false);
    }
  }

  function submit(e) {
    e.preventDefault();
    const body = new FormData();
    for (const key of ["name", "description", "price"]) body.set(key, form[key]);
    body.set("category_id", form.category_id ?? "");
    body.set("is_available", original && !original.is_available ? "0" : "1");
    if (picker.current.files[0]) body.set("photo", picker.current.files[0]);
    if (remove) body.set("remove_photo", "1");
    send(edit ? "PUT" : "POST", form.id, body, edit ? "Perubahan tersimpan." : "Menu ditambahkan.");
  }

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  return (
    <div className="row g-4">
      <div className="col-12">
        <CategoryEditor categories={categories} disabled={busy} onSaved={next => {
          setCategories(next);
          const exists = id => next.some(c => c.id === Number(id));
          setMenus(rows => rows.map(m => exists(m.category_id) ? m : { ...m, category_id: null }));
          setForm(current => exists(current.category_id) ? current : { ...current, category_id: null });
        }}/>
      </div>
      <div className="col-lg-4">
        <form ref={panel} className={s.panel} onSubmit={submit}>
          <h2 className="h5 fw-bold mb-3">{edit ? "Ubah menu" : "Tambah menu"}</h2>
          {error && <p role="alert" className="alert alert-danger py-2">{error}</p>}
          {notice && <p role="status" className="alert alert-success py-2">{notice}</p>}
          <fieldset disabled={busy}>
            <label htmlFor="photo" className="mb-2">Foto menu (opsional)</label>
            <MenuPhoto name={form.name} imageKey={!remove && original?.image_key} editor preview={preview}/>
            <input id="photo" ref={picker} className="form-control" type="file" accept={PHOTO_TYPES.join(",")}
              onChange={choose} aria-describedby="photo-hint"/>
            <div id="photo-hint" className="form-text">JPG, PNG atau WebP. Maksimal 3 MB dan 24 MP. Foto akan dipotong sesuai bingkai.</div>
            {(preview || remove) ?
              <button className="btn btn-link p-0" type="button" onClick={resetPhoto}>
                {remove ? "Urungkan hapus foto" : "Batalkan pilihan foto"}
              </button> :
              original?.image_key && <button type="button" className="btn btn-link p-0 text-danger" onClick={() => setRemove(true)}>Hapus foto</button>}
            <label htmlFor="name" className="mt-3">Nama menu</label>
            <input id="name" name="name" className="form-control" value={form.name} minLength={2} maxLength={150} onChange={change} required />
            <label htmlFor="category" className="mt-3">Kategori</label>
            <select id="category" name="category_id" className="form-select" value={form.category_id ?? ""} onChange={change}>
              <option value="">Tanpa kategori</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <label htmlFor="desc" className="mt-3">Deskripsi (opsional)</label>
            <textarea id="desc" name="description" className="form-control" rows="2" maxLength={1000} value={form.description} onChange={change} />
            <label htmlFor="price" className="mt-3">Harga (Rp)</label>
            <input id="price" name="price" type="number" min="1" max="10000000" step="1" className="form-control" value={form.price} onChange={change} required />
            <div className="d-flex gap-2 mt-3">
              <button className={`btn flex-grow-1 ${s.save}`} type="submit">{busy ? "Menyimpan…" : edit ? "Simpan perubahan" : "Tambah menu"}</button>
              {edit && <button type="button" className="btn btn-outline-secondary" onClick={() => start()}>Batal</button>}
            </div>
          </fieldset>
        </form>
      </div>
      <section className="col-lg-8" aria-label="Daftar menu">
        <h2 className="h5 fw-bold mb-3">Daftar menu ({menus.length})</h2>
        {!menus.length && <p>Belum ada menu.</p>}
        {menus.map(m => <article key={m.id} className={s.row}>
          <MenuPhoto name={m.name} imageKey={m.image_key} compact/>
          <div className={s.detail}>
            <h3 className="h6 fw-bold mb-1">{m.name}</h3>
            <div className="small text-success">{categories.find(c => c.id === m.category_id)?.name || "Tanpa kategori"}</div>
            {m.description && <p className="small text-secondary mb-1">{m.description}</p>}
            {formatRupiah(m.price)} <span className={`badge ${m.is_available ? "text-bg-success" : "text-bg-secondary"}`}>{m.is_available ? "Tersedia" : "Habis"}</span>
          </div>
          <div className={s.actions}>
            <button disabled={busy} className="btn btn-sm btn-outline-success" onClick={() => start(m)}>Ubah</button>
            <button disabled={busy} className="btn btn-sm btn-outline-secondary" onClick={() =>
              send("PUT", m.id, JSON.stringify({ name: m.name, description: m.description, price: m.price, is_available: !m.is_available }), "Status diperbarui.")}>
              {m.is_available ? "Tandai Habis" : "Tandai Tersedia"}
            </button>
            <button disabled={busy} className="btn btn-sm btn-outline-danger" onClick={() => {
              if (window.confirm(`Hapus menu "${m.name}" beserta fotonya?`)) send("DELETE", m.id, undefined, "Menu dihapus.");
            }}>Hapus</button>
          </div>
        </article>)}
      </section>
    </div>
  );
}
