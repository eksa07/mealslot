import { readMenu, menuFailure } from "@/lib/services/menuPhotos";
import { getSession, requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { listMenus, parseMenuInput, createMenu } from "@/lib/services/menus";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

// Pemilik melihat semua menu. Selain pemilik hanya melihat menu yang tersedia.
export async function GET() {
  const user = await getSession();
  const isOwner = user?.role === ROLES.PEMILIK;
  const menus = await listMenus({ onlyAvailable: !isOwner });
  return Response.json({ menus });
}

export async function POST(request) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;

  try {
    const photo = await readMenu(request);
    const parsed = parseMenuInput(photo.input);
    if (parsed.error) return Response.json({ message: parsed.error }, { status: 400 });
    const menu = await createMenu(parsed.data, photo);
    await logActivity(user.id, "menu_create", `Menu ditambah: ${menu.name}`);
    return Response.json({ menu }, { status: 201 });
  } catch (e) {
    return menuFailure(e);
  }
}
