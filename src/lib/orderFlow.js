// Alur status pesanan. Dipakai server (validasi) dan browser (menentukan tombol).
import { ORDER_STATUS, ORDER_TYPE } from "@/lib/constants";

const { MENUNGGU_PEMBAYARAN, DIPROSES, SIAP_DIAMBIL, DALAM_PENGIRIMAN, SELESAI, DIBATALKAN } = ORDER_STATUS;

// Status berikutnya dari sebuah pesanan, atau null jika sudah berakhir.
export function nextStatus(status, orderType) {
  const delivery = orderType === ORDER_TYPE.DELIVERY;
  if (status === MENUNGGU_PEMBAYARAN) return DIPROSES;
  if (status === DIPROSES) return delivery ? DALAM_PENGIRIMAN : SIAP_DIAMBIL;
  if (status === (delivery ? DALAM_PENGIRIMAN : SIAP_DIAMBIL)) return SELESAI;
  return null;
}

export function isFinished(status) {
  return status === SELESAI || status === DIBATALKAN;
}
