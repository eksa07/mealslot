export function formatRupiah(value) {
  return `Rp${Number(value).toLocaleString("id-ID")}`;
}

// "2026-12-26" -> "Sab, 26 Des 2026"
export function formatDate(date) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("id-ID", {
    weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}
