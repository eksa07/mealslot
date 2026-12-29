// Hanya alamat internal yang boleh jadi tujuan setelah login (mencegah open redirect).
export function safeNext(value) {
  if (typeof value !== "string") return null;
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  // tab/enter ditolak karena browser membuangnya, sehingga "/\t/situs" menjadi "//situs"
  if (value.includes("\\") || /[\u0000-\u001f]/.test(value)) return null;
  return value;
}
