import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { listQuickAddPrintings } from "@/lib/quick-add-catalog";
import { addNewPrintings } from "@/lib/new-printings";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (!(await getCurrentUser())) return Response.json({ error: "Sign in to view printings." }, { status: 401, headers });
  const params = new URL(request.url).searchParams;
  const name = (params.get("name") ?? "").trim();
  if (!name || name.length > 300) return Response.json({ error: "Choose a card name." }, { status: 400, headers });
  const printings = await listQuickAddPrintings(prisma, name);
  // `new=1` asks Scryfall too. Only for cards the site knows, so this cannot be used to look up anything else.
  if (params.get("new") !== "1" || !printings.length) return Response.json({ name, printings }, { headers });
  const { checked, added } = await addNewPrintings(prisma, name);
  return Response.json({ name, checked, printings: added ? await listQuickAddPrintings(prisma, name) : printings }, { headers });
}
