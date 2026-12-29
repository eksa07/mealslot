// Waktu "sekarang" menurut zona waktu Jakarta, tidak bergantung pada zona waktu server.
// Penting saat di-hosting: server biasanya memakai UTC.
const TZ = "Asia/Jakarta";

// Contoh hasil: { date: "2026-12-24", datetime: "2026-12-24 14:05:09" }
export function nowJakarta(now = new Date()) {
  const s = now.toLocaleString("sv-SE", { timeZone: TZ });
  return { date: s.slice(0, 10), datetime: s };
}
