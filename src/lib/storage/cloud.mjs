import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";

export const isCloudKey = key => typeof key === "string" && /^cl_[a-f0-9-]{36}\.webp$/.test(key);
export const isLocalKey = key => typeof key === "string" && /^[a-f0-9-]{36}\.webp$/.test(key);

export function config() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret, MEDIA_NAMESPACE: folder } = process.env;
  if (!/^[a-z0-9_-]+$/i.test(cloud_name || "") || !api_key || !api_secret ||
      !/^[a-z0-9_-]{1,40}$/i.test(folder || "")) throw new Error("Konfigurasi Cloudinary belum lengkap.");
  return { cloud_name, api_key, api_secret, secure: true, timeout: 25000 };
}

function id(key) {
  if (!isCloudKey(key)) throw new Error("Referensi foto tidak valid.");
  return "mealslot/" + process.env.MEDIA_NAMESPACE + "/" + key.slice(3,-5);
}

export function photoURL(key) {
  const opts = config();
  return "https://res.cloudinary.com/" + opts.cloud_name + "/image/upload/" + id(key) + ".webp";
}

export async function upload(bytes) {
  const opts = config();
  const key = "cl_" + randomUUID() + ".webp";
  const public_id = id(key);
  const media = await new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      ...opts, public_id, resource_type: "image", format: "webp", overwrite: false
    }, (err, data) => err ? reject(err) : resolve(data));
    stream.on("error", reject);
    stream.end(bytes);
  });
  if (media?.public_id !== public_id || media.format !== "webp" || media.existing)
    throw new Error("Unggahan belum terverifikasi.");
  return key;
}

export async function destroy(key) {
  const opts = config();
  const response = await cloudinary.uploader.destroy(id(key), { ...opts, invalidate: true });
  if (!["ok","not found"].includes(response?.result)) throw new Error("Penghapusan belum terverifikasi.");
}
