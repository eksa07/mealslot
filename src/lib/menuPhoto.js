export const PHOTO_LIMIT = 3 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
export function photoError(file) {
  if (!file || !PHOTO_TYPES.includes(file.type)) return "Pilih gambar JPG, PNG atau WebP.";
  if (!file.size || file.size > PHOTO_LIMIT) return "Pilih foto yang tidak kosong, maksimal 3 MB.";
  return "";
}
