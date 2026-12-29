import { ownerAction } from "@/lib/apiHandler";
import { changeCategory, listCategories } from "@/lib/services/categories";
import { logActivity } from "@/lib/services/activity";

async function save(request) {
  return ownerAction(async user => {
    const id = await changeCategory(request.method, await request.json());
    await logActivity(user.id, "category_change", `${request.method} kategori #${id}`);
    return { categories: await listCategories(), id };
  });
}

export async function POST(request) { return save(request); }
export async function PUT(request) { return save(request); }
export async function DELETE(request) { return save(request); }
