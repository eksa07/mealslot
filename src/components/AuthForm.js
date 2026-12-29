"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function AuthForm({ mode, next }) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function onChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || "Terjadi kesalahan.");
        return;
      }
      router.push(next || data.redirect || "/"); // next sudah divalidasi di halaman
      router.refresh();
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card card-body">
      {error && <div className="alert alert-danger py-2">{error}</div>}

      {isRegister && (
        <div className="mb-3">
          <label className="form-label">Nama</label>
          <input name="name" className="form-control" value={form.name} onChange={onChange} required />
        </div>
      )}

      <div className="mb-3">
        <label className="form-label">Email</label>
        <input name="email" type="email" className="form-control" value={form.email} onChange={onChange} required />
      </div>

      <div className="mb-3">
        <label className="form-label">Password</label>
        <input
          name="password"
          type="password"
          className="form-control"
          value={form.password}
          onChange={onChange}
          minLength={isRegister ? 6 : undefined}
          required
        />
        {isRegister && <div className="form-text">Minimal 6 karakter.</div>}
      </div>

      <button type="submit" className="btn btn-primary" disabled={loading}>
        {loading ? "Memproses..." : isRegister ? "Daftar" : "Masuk"}
      </button>
    </form>
  );
}
