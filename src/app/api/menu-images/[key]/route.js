import { isCloudKey, photoURL } from "@/lib/storage/cloud.mjs";
import { readPhoto } from "@/lib/services/menuPhotos";

export const runtime = "nodejs";

export async function GET(_request, { params }) {
  const { key } = await params;
  try {
    if (isCloudKey(key)) return Response.redirect(photoURL(key), 302);
    const bytes = await readPhoto(key);
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(bytes, { headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (e) {
    return new Response(null, { status: e.code === "ENOENT" ? 404 : 503 });
  }
}
