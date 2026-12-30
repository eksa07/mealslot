"use client";

import { useState } from "react";
import { bannerFields, bannerModes } from "@/lib/bannerOptions";
import { PHOTO_TYPES, photoError } from "@/lib/menuPhoto";
import StoreBanner from "./StoreBanner";
import s from "./SettingsForm.module.css";

export default function BannerEditor({ value, onChange, brand, status, name, upload, setUpload }) {
  const [warning, setWarning] = useState("");
  function edit(patch) {
    onChange({ ...value, ...patch });
  }
  function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    const problem = photoError(file);
    setWarning(problem);
    if (problem) return;
    setUpload({ file, url: URL.createObjectURL(file) });
    edit({});
  }
  const photo = upload?.url || value.photo;
  return (
    <section className={s.booking} aria-label="Banner beranda">
      <div className={s.bookingHead}>
        <div>
          <h2>Banner beranda</h2>
          <small>Status checkout selalu mengikuti jadwal dan jeda restoran.</small>
        </div>
        <div className={s.modes} role="group" aria-label="Tampilan banner">
          {Object.entries(bannerModes).map(([key, label]) =>
            <button key={key} type="button" aria-pressed={value.mode === key}
              onClick={() => { setWarning(""); edit({ mode: key }); }}>{label}</button>)}
        </div>
      </div>
      {value.mode === "custom" && <div className={s.inputs}>
        <div>
          {bannerFields.map(({ key, label, max, hint }) => <div className="mb-2" key={key}>
            <label htmlFor={"banner-" + key}>{label}{key === "title" ? " *" : ""}</label>
            {key === "description" ? <textarea id="banner-description" rows={3}
              className="form-control" value={value.description} maxLength={max} placeholder={hint}
              onChange={e => edit({ description: e.target.value })} /> :
            <input id={"banner-" + key} className="form-control" type="text" maxLength={max}
              value={value[key]} required={key === "title"} pattern={key === "title" ? ".*\\S.*" : undefined}
              placeholder={hint} onChange={e => edit({ [key]: e.target.value })} />}
          </div>)}
        </div>
        <div>
          <div className="fw-semibold mb-1">Foto banner (opsional)</div>
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <input id="banner-photo" type="file" className={s.hiddenFile} accept={PHOTO_TYPES.join(",")} onChange={choose} />
            <label htmlFor="banner-photo" className="btn btn-outline-secondary mb-0">{photo ? "Ganti foto" : "Pilih foto"}</label>
            <small>{upload?.file.name || (photo ? "Foto tersimpan" : "Menggunakan ilustrasi bawaan")}</small>
          </div>
          <small>JPG, PNG atau WebP, maksimal 3 MB dan 24 MP. Letakkan hidangan di tengah foto agar terlihat di HP.</small>
          {warning && <div role="alert" className="text-danger">{warning}</div>}
          {photo && <div>
            <button type="button" className="btn btn-link text-danger p-0" onClick={() => {
              setWarning("");
              if (upload) { setUpload(null); edit({}); }
              else edit({ photo: "" });
            }}>{upload ? "Batalkan pilihan foto" : "Hapus foto banner"}</button>
          </div>}
          <label htmlFor="banner-color" className="d-block mt-3">Warna latar</label>
          <div className="d-flex gap-2 align-items-center flex-wrap">
            <input id="banner-color" type="color" className="form-control form-control-color"
              value={value.color || brand} onChange={e => edit({ color: e.target.value })} />
            {value.color ? <button className="btn btn-link p-0" type="button" onClick={() => edit({ color: "" })}>Ikuti warna utama</button>
              : <small>Mengikuti warna utama</small>}
          </div>
          <small>Warna terang digelapkan otomatis agar teks mudah dibaca.</small>
        </div>
      </div>}
      <div className={s.previewLabel}>Pratinjau pelanggan</div>
      <StoreBanner banner={{ ...value, photo }} name={name} status={status} brand={brand} preview />
    </section>
  );
}
