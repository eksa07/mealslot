import { requireApiRole } from "@/lib/auth";
import { exportCatalog, importCatalog } from "@/lib/services/catalog";
import { MenuError } from "@/lib/services/menuPhotos";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

function failure(e) {
  if (e instanceof MenuError) return Response.json({message:e.message},{status:e.status});
  console.error("Katalog",e.code || e.name);
  return Response.json({message:"Proses terganggu. Periksa Kelola Menu sebelum mencoba lagi."},{status:500});
}

export async function GET(request) {
  const {error} = await requireApiRole(["pemilik"]);
  if (error) return error;
  try {
    const photos = new URL(request.url).searchParams.get("photos") !== "0";
    const json = await exportCatalog(photos);
    return new Response(json,{headers:{"Content-Type":"application/json","Cache-Control":"private, no-store",
      "Content-Disposition":'attachment; filename="katalog-mealslot.json"'}});
  } catch(e) { return failure(e); }
}

export async function POST(request) {
  const {user,error} = await requireApiRole(["pemilik"]);
  if (error) return error;
  const params = new URL(request.url).searchParams;
  const revision = request.headers.get("x-catalog-revision");
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json" ||
      request.headers.get("sec-fetch-site") === "cross-site")
    return Response.json({message:"Gunakan halaman Katalog MealSlot."},{status:403});
  try {
    const result = await importCatalog(request,params.get("mode"),revision);
    if (revision !== null) {
      const changed = result.rows.filter(r=>r.action !== "Lewati").length;
      await logActivity(user.id,"catalog_import",changed+" menu ditulis, "+result.additions.length+" kategori baru");
    }
    return Response.json(result,{headers:{"Cache-Control":"no-store"}});
  } catch(e) { return failure(e); }
}
