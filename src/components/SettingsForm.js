"use client";

import { useEffect, useRef, useState } from "react";
import BannerEditor from "./BannerEditor";
import ReservationSettings from "./ReservationSettings";
import { reservationFields, policyProblem } from "@/lib/reservationPolicy";
import { useRouter } from "next/navigation";
import { services, fields, accent } from "@/lib/restaurantOptions";
import { PHOTO_TYPES, photoError } from "@/lib/menuPhoto";
import s from "./SettingsForm.module.css";

export default function SettingsForm({ initial, status }) {
  const router = useRouter();
  const picker = useRef(null);
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [upload, setUpload] = useState(null);
  const [preview, setPreview] = useState("");
  const [remove, setRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const active = services.filter(({ key }) => draft.enabled[key]);
  const logo = preview || (remove ? "" : saved.logo);
  const problem = policyProblem(draft.reservation, draft.enabled.dine_in);
  const shade = accent(draft.color);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => () => { if (upload) URL.revokeObjectURL(upload.url); }, [upload]);

  function change(patch) {
    setMessage("");
    setError("");
    setDraft({ ...draft, ...patch });
  }

  function clearPhoto() {
    setPreview("");
    setRemove(false);
    picker.current.value = "";
  }

  function choose(e) {
    const file = e.target.files[0];
    setPreview("");
    setRemove(false);
    setMessage("");
    setError("");
    if (!file) return;
    const problem = photoError(file);
    if (problem) { clearPhoto(); setError(problem); return; }
    setPreview(URL.createObjectURL(file));
  }

  async function save(e) {
    e.preventDefault();
    if (!active.length || busy || Boolean(problem)) return;
    setBusy(true);
    setMessage("");
    setError("");
    const data = new FormData();
    const next = { ...draft };
    for (const { key } of fields) {
      next[key] = draft[key].trim();
      data.set(key, next[key]);
    }
    data.set("reservation_enabled", draft.reservation.reservation_enabled ? "1" : "0");
    if (draft.reservation.reservation_enabled) {
      for (const { key } of reservationFields) data.set(key, draft.reservation[key]);
    }
    data.set("revision", String(saved.revision));
    data.set("color", draft.color);
    for (const { key } of services) data.set(key, draft.enabled[key] ? "1" : "0");
    if (picker.current.files[0]) data.set("photo", picker.current.files[0]);
    if (draft.banner !== saved.banner || upload) {
      const { photo, ...options } = draft.banner;
      data.set("banner", JSON.stringify({ ...options, remove: Boolean(saved.banner.photo && !photo && !upload) }));
      if (upload) data.set("banner_photo", upload.file);
    }
    if (remove) data.set("remove_photo", "1");
    try {
      const res = await fetch("/api/restaurant-settings", { method: "PUT", body: data });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.revision == null) {
        setError(result.message || "Perubahan belum tersimpan. Periksa ukuran logo dan koneksi.");
        return;
      }
      next.reservation = result.reservation;
      next.revision = result.revision;
      next.logo = result.logo ?? saved.logo;
      if (result.banner) next.banner = result.banner;
      setUpload(null);
      setSaved(next);
      setDraft(next);
      clearPhoto();
      setMessage("Pengaturan tersimpan.");
      router.refresh();
    } catch {
      setError("Koneksi terputus. Muat ulang untuk memeriksa perubahan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className={s.form} style={{ "--accent": shade }}>
      <fieldset className={s.columns} disabled={busy}>
        <section className={s.box}>
          <h2>Profil restoran</h2>
          <label htmlFor="logo">Logo restoran</label>
          <input id="logo" className="form-control" type="file" accept={PHOTO_TYPES.join(",")} ref={picker} onChange={choose} />
          <small>JPG, PNG atau WebP, maksimal 3 MB dan 24 MP. Gunakan logo persegi.</small>
          {(preview || remove || saved.logo) && <button type="button" className="btn btn-link text-danger d-block p-0"
            onClick={() => {
              change({});
              if (preview || remove) clearPhoto();
              else setRemove(true);
            }}>{preview ? "Batalkan pilihan" : remove ? "Urungkan hapus" : "Hapus logo"}</button>}
          {fields.map(({ key, label, max }) => (
            <div key={key}>
              <label htmlFor={key}>{label}{key === "name" ? " *" : ""}</label>
              <input className="form-control" type={key === "phone" ? "tel" : "text"} id={key}
                value={draft[key]} maxLength={max} required={key === "name"}
                onChange={e => change({ [key]: e.target.value })} />
            </div>
          ))}
          <small>Jam dari Jadwal layanan mengatur checkout dan menggantikan teks jam operasional di beranda.</small>
          <label htmlFor="color">Warna utama</label>
          <div className="d-flex align-items-center gap-3">
            <input type="color" className="form-control form-control-color" id="color"
              value={draft.color} onChange={e => change({ color: e.target.value })}/>
            <span>{draft.color.toUpperCase()}</span>
          </div>
          <small>Warna terang disesuaikan agar tulisan tetap terbaca.</small>
        </section>
        <div>
          <section className={s.sample} aria-label="Pratinjau profil">
            <div className={s.mark}>
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logo} alt="Pratinjau logo" />
              ) : draft.name.trim().slice(0, 1).toUpperCase()}
            </div>
            <div>
              <small>Pratinjau profil</small>
              <h2>{draft.name || "Nama restoran"}</h2>
              {draft.hours && <div>{draft.hours}</div>}
              {draft.address && <div>{draft.address}</div>}
              {draft.phone && <div>{draft.phone}</div>}
            </div>
          </section>
          <section className={s.box}>
            <h2>Layanan pemesanan</h2>
            <small>Perubahan hanya berlaku untuk pesanan baru. Pesanan lama tetap dapat diselesaikan.</small>
            {services.map(({ key, label, hint }) => (
              <label key={key} className={s.option}>
                <span><strong>{label}</strong><small>{hint}</small></span>
                <input type="checkbox" role="switch" aria-label={label} checked={draft.enabled[key]}
                  onChange={e => {
                    const checked = e.target.checked;
                    change({
                      enabled: { ...draft.enabled, [key]: checked },
                      reservation: key === "dine_in" && !checked
                        ? { ...saved.reservation, reservation_enabled: false } : draft.reservation,
                    });
                  }}/>
              </label>
            ))}
            {!active.length ? <p className="text-danger mb-0" role="alert">Aktifkan minimal satu layanan.</p> :
              <small>{active.length} dari 3 aktif. Layanan nonaktif ditandai “Tidak tersedia” saat checkout.</small>}
          </section>
        </div>
        <BannerEditor value={draft.banner} brand={shade} status={status} name={draft.name}
          upload={upload} setUpload={setUpload} onChange={banner => change({ banner })} />
        <ReservationSettings policy={draft.reservation} dineIn={draft.enabled.dine_in}
          onChange={reservation => change({ reservation })} />
      </fieldset>
      <div className={s.actions}>
        <div aria-live="polite">
          {error && <span className="text-danger" role="alert">{error}</span>}
          {message && <span className="text-success">{message}</span>}
        </div>
        <button type="button" className="btn btn-outline-secondary" disabled={busy}
          onClick={() => router.push("/pemilik")}>Kembali</button>
        <button className={s.save} disabled={!active.length || busy || Boolean(problem)} type="submit">
          {busy ? "Menyimpan…" : "Simpan perubahan"}
        </button>
      </div>
    </form>
  );
}
