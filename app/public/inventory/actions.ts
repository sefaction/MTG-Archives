"use server";

import { revalidatePath } from "next/cache";
import { savePublicTradeWish } from "@/lib/public-trade-wish";
import { requireLogin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function formString(fd: FormData, name: string) {
  return String(fd.get(name) || "").trim();
}

function positiveQuantity(value: FormDataEntryValue | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 999) : 1;
}

export async function addPublicInventoryToTradeWishlist(fd: FormData) {
  const user = await requireLogin();
  if (!user.playerId)
    throw new Error("Your account is not linked to an inventory owner.");

  const inventoryItemId = formString(fd, "inventoryItemId");
  if (!inventoryItemId) throw new Error("Select a public inventory item.");

  const quantity = positiveQuantity(fd.get("quantity"));
  const notes = formString(fd, "notes") || null;
  await prisma.$transaction((tx) =>
    savePublicTradeWish(tx, user, inventoryItemId, quantity, notes),
  );
  revalidatePath("/wishlist");
  revalidatePath("/trades");
  revalidatePath("/public/inventory");
}
