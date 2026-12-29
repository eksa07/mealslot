export const services = [
  { key: "dine_in", label: "Makan di tempat", hint: "Pelanggan datang dan makan di restoran." },
  { key: "pickup", label: "Take Away", hint: "Pelanggan mengambil pesanan untuk dibawa pulang." },
  { key: "delivery", label: "Delivery", hint: "Kurir restoran mengantar ke alamat pelanggan." },
];

export const fields = [
  { key: "name", label: "Nama restoran", max: 100 },
  { key: "phone", label: "Nomor telepon", max: 40 },
  { key: "address", label: "Alamat", max: 500 },
  { key: "hours", label: "Jam operasional", max: 200 },
];

// Gelapkan warna sangat terang agar teks putih pada tombol tetap terbaca.
export function accent(hex) {
  const rgb = hex.slice(1).match(/../g).map(x => parseInt(x, 16));
  function luminance() {
    return rgb.reduce((sum, v, i) => {
      const n = v / 255;
      return sum + [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    }, 0);
  }
  while (luminance() > 0.18) {
    for (let i = 0; i < 3; i++) rgb[i] = Math.floor(rgb[i] * 0.94);
  }
  return "#" + rgb.map(v => v.toString(16).padStart(2, "0")).join("");
}
