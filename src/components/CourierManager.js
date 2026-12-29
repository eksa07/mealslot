"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const EMPTY = { name: "", email: "", password: "" };

export default function CourierManager({ couriers }) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [reset, setReset] = useState(null); // { id, password }
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(url, method, body) {
    setError("");
    setBusy(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Terjadi kesalahan.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("Tidak dapat terhubung ke server.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const field = (key, label, type) => (
    <div className="col-md-3">
      <input className="form-control" type={type} placeholder={label} aria-label={label} required
        autoComplete="new-password" value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}
      <form className="row g-2 mb-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await send("/api/couriers", "POST", form)) setForm(EMPTY);
      }}>
        {field("name", "Nama kurir", "text")}
        {field("email", "Email", "email")}
        {field("password", "Password (min. 6)", "password")}
        <div className="col-md-3">
          <button className="btn btn-primary w-100" disabled={busy}>Tambah kurir</button>
        </div>
      </form>

      {couriers.length === 0 && <p className="text-secondary">Belum ada akun kurir.</p>}
      <ul className="list-group">
        {couriers.map((c) => (
          <li key={c.id} className="list-group-item">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
              <div className="text-break">
                <strong>{c.name}</strong>{" "}
                {!c.is_active && <span className="badge text-bg-secondary">Nonaktif</span>}
                <div className="small text-secondary">{c.email}, {c.active_tasks} tugas berjalan</div>
              </div>
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm" disabled={busy}
                  onClick={() => setReset({ id: c.id, password: "" })}>Ganti password</button>
                <button type="button" className="btn btn-outline-primary btn-sm" disabled={busy}
                  onClick={() => send(`/api/couriers/${c.id}`, "PATCH", { is_active: !c.is_active })}>
                  {c.is_active ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </div>
            </div>
            {reset?.id === c.id && (
              <form className="input-group input-group-sm mt-2" onSubmit={async (e) => {
                e.preventDefault();
                if (await send(`/api/couriers/${c.id}`, "PATCH", { password: reset.password })) setReset(null);
              }}>
                <input type="password" className="form-control" placeholder="Password baru" aria-label="Password baru"
                  autoComplete="new-password" minLength={6} maxLength={72} required value={reset.password}
                  onChange={(e) => setReset({ id: c.id, password: e.target.value })} />
                <button className="btn btn-primary" disabled={busy}>Simpan</button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
