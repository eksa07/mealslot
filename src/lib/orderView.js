// Tampilan status pesanan untuk pelanggan: warna lencana dan tahapan progres.
import { ORDER_STATUS, ORDER_TYPE } from "@/lib/constants";

// Urutan tahap: 0 menunggu pembayaran, 1 diproses, 2 siap/dikirim, 3 selesai
const STAGE = {
  [ORDER_STATUS.MENUNGGU_PEMBAYARAN]: 0,
  [ORDER_STATUS.DIPROSES]: 1,
  [ORDER_STATUS.SIAP_DIAMBIL]: 2,
  [ORDER_STATUS.DALAM_PENGIRIMAN]: 2,
  [ORDER_STATUS.SELESAI]: 3,
};

export function badgeClass(status, isPaid) {
  if (status === ORDER_STATUS.DIBATALKAN) return "text-bg-danger";
  if (status === ORDER_STATUS.SELESAI) return "text-bg-success";
  if (status === ORDER_STATUS.MENUNGGU_PEMBAYARAN && !isPaid) return "text-bg-warning";
  return "text-bg-primary";
}

// Mengembalikan daftar tahap: [{ label, state: "done" | "current" | "todo", note }]
export function progressSteps(orderType, status, isPaid) {
  const stage = STAGE[status] ?? 0;
  const paidDone = isPaid || stage >= 1;
  const readyLabel =
    orderType === ORDER_TYPE.DELIVERY ? "Dalam pengiriman"
    : orderType === ORDER_TYPE.DINE_IN ? "Siap disajikan"
    : "Siap diambil";

  return [
    { label: "Pembayaran", state: paidDone ? "done" : "current", note: "" },
    {
      label: "Diproses restoran",
      state: !paidDone ? "todo" : stage >= 2 ? "done" : "current",
      note: paidDone && stage === 0 ? "Menunggu restoran memproses pesananmu" : "",
    },
    { label: readyLabel, state: stage >= 3 ? "done" : stage === 2 ? "current" : "todo", note: "" },
    { label: "Selesai", state: stage >= 3 ? "done" : "todo", note: "" },
  ];
}
