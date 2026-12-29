// Identitas restoran dibaca dari .env.local (FR-17).
// Restoran baru = ganti nilai di .env.local, tanpa mengubah kode.

export const restaurant = {
  name: process.env.RESTO_NAME || "MealSlot",
  color: process.env.RESTO_COLOR || "#0d6efd",
  logo: process.env.RESTO_LOGO || "", // contoh: /logo.png (berkas ada di folder public/)
  address: process.env.RESTO_ADDRESS || "",
  phone: process.env.RESTO_PHONE || "",
  hours: process.env.RESTO_HOURS || "",
};
