"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

// Memuat ulang data halaman secara berkala (hanya saat tab sedang dibuka).
// Dipakai agar pelanggan melihat perubahan status tanpa menekan tombol muat ulang.
export default function AutoRefresh({ seconds = 15 }) {
  const router = useRouter();

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);

  return null;
}
