"use client";

import { useState } from "react";
import s from "./MenuPhoto.module.css";

export default function MenuPhoto({ imageKey, name, preview, compact = false, editor = false }) {
  const [failed, setFailed] = useState("");
  const src = preview || (imageKey ? "/api/menu-images/" + encodeURIComponent(imageKey) : "");
  if (!src && !editor && !compact) return null;
  return (
    <div className={compact ? s.thumb : editor ? s.preview : s.cover}>
      {src && failed !== src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name || "Pratinjau foto menu"} loading={editor ? "eager" : "lazy"}
          onError={() => setFailed(src)} />
      ) : (
        <div className={s.fallback}>
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M3 24h26M5 21a11 11 0 0 1 22 0ZM16 10V6m-3 0h6" strokeLinecap="round"/>
          </svg>
          {!compact && <span>{src ? "Foto tidak dapat ditampilkan" : "Belum ada foto"}</span>}
        </div>
      )}
    </div>
  );
}
