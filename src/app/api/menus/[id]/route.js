import { readMenu, menuFailure } from "@/lib/services/menuPhotos";
import { requireApiRole } from "@/lib/auth";
import { ROLES } from "@/lib/constants";
import { parseMenuInput, updateMenu, deleteMenu } from "@/lib/services/menus";
import { logActivity } from "@/lib/services/activity";

export const dynamic = "force-dynamic";

async function readId(params) {
  const { id } = await params; // di Next.js 16, params berupa Promise
  const num = Number(id);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function PUT(request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;

  const id = await readId(params);
  if (!id) return Response.json({ message: "ID menu tidak valid." }, { status: 400 });

  try {
    const photo = await readMenu(request);
    const parsed = parseMenuInput(photo.input);
    if (parsed.error) return Response.json({ message: parsed.error }, { status: 400 });
    const menu = await updateMenu(id, parsed.data, photo);
    await logActivity(user.id, "menu_update", `Menu diubah: ${menu.name}`);
    return Response.json({ menu });
  } catch (e) {
    return menuFailure(e);
  }
}

export async function DELETE(_request, { params }) {
  const { user, error } = await requireApiRole([ROLES.PEMILIK]);
  if (error) return error;

  const id = await readId(params);
  if (!id) return Response.json({ message: "ID menu tidak valid." }, { status: 400 });

  try {
    const menu = await deleteMenu(id);
    await logActivity(user.id, "menu_delete", `Menu dihapus: ${menu.name}`);
    return Response.json({ ok: true });
  } catch (e) {
    return menuFailure(e);
  }
}
