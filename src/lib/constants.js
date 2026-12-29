// Semua nilai tetap (peran dan status) didefinisikan sekali di sini.

export const ROLES = {
  PEMILIK: "pemilik",
  KURIR: "kurir",
  PELANGGAN: "pelanggan",
};

// Halaman utama tiap peran setelah login
export const ROLE_HOME = {
  pemilik: "/pemilik",
  kurir: "/kurir",
  pelanggan: "/",
};

export const ORDER_TYPE = { PICKUP: "pickup", DINE_IN: "dine_in", DELIVERY: "delivery" };

export const ORDER_TYPE_LABEL = {
  pickup: "Pickup (take away)",
  dine_in: "Makan di tempat",
  delivery: "Delivery",
};

export const ORDER_STATUS = {
  MENUNGGU_PEMBAYARAN: "menunggu_pembayaran",
  DIPROSES: "diproses",
  SIAP_DIAMBIL: "siap_diambil",
  DALAM_PENGIRIMAN: "dalam_pengiriman",
  SELESAI: "selesai",
  DIBATALKAN: "dibatalkan",
};

export const PAYMENT_STATUS = { PENDING: "pending", PAID: "paid", FAILED: "failed" };

export const DELIVERY_STATUS = { DITUGASKAN: "ditugaskan", DIANTAR: "diantar", SELESAI: "selesai" };

export const ORDER_STATUS_LABEL = {
  menunggu_pembayaran: "Menunggu pembayaran",
  diproses: "Diproses",
  siap_diambil: "Siap diambil",
  dalam_pengiriman: "Dalam pengiriman",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

// Makan di tempat memakai nilai siap_diambil, tetapi ditampilkan "Siap disajikan"
export function statusLabel(status, orderType) {
  if (status === ORDER_STATUS.SIAP_DIAMBIL && orderType === ORDER_TYPE.DINE_IN) return "Siap disajikan";
  return ORDER_STATUS_LABEL[status] || status;
}
