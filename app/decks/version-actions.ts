"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deckToolHref } from "@/components/DeckToolsNav";
import { getAccessScope, requireLogin } from "@/lib/auth";
import { getDeckManagementPolicy } from "@/lib/deck-management-policy";
import { createDeckVersion, deleteDeckVersion, DeckVersionError, renameDeckVersion } from "@/lib/deck-versions";
import { DeckTradeWriteError } from "@/lib/deck-write-fence";
import { prisma } from "@/lib/prisma";

/** Versions stay editable while Main is locked by the League or reserved in a trade: they never change Main. */
async function requireOwnDeck(deckId: string) {
  const user = await requireLogin();
  const scope = await getAccessScope(user);
  const { deck, canManage } = await getDeckManagementPolicy(String(deckId), user, scope?.mode === "admin");
  if (!deck || !canManage) throw new DeckVersionError("You can only change your own decks.");
  return deck;
}

function problem(error: unknown) {
  if (error instanceof DeckVersionError || error instanceof DeckTradeWriteError) return { error: error.message };
  console.error("deck_version_failed", error);
  return { error: "That did not work. Refresh and try again." };
}

export async function addDeckVersion(input: { deckId: string; name: string; tool: string }): Promise<{ error?: string }> {
  let id: string;
  try {
    const deck = await requireOwnDeck(input.deckId);
    ({ id } = await prisma.$transaction((tx) => createDeckVersion(tx, {
      sourceDeckId: deck.id, ownerUserId: deck.ownerUserId, name: String(input.name),
    }), { timeout: 30_000 }));
  } catch (error) { return problem(error); }
  revalidatePath("/decks/[deckId]", "page");
  redirect(deckToolHref(id, input.tool));
}

export async function saveDeckVersionName(input: { id: string; name: string }): Promise<{ error?: string }> {
  try {
    const deck = await requireOwnDeck(input.id);
    await prisma.$transaction((tx) => renameDeckVersion(tx, { id: deck.id, ownerUserId: deck.ownerUserId, name: String(input.name) }));
  } catch (error) { return problem(error); }
  revalidatePath("/decks/[deckId]", "page");
  return {};
}

export async function removeDeckVersion(input: { id: string; viewing: string; tool: string }): Promise<{ error?: string }> {
  let main: string;
  try {
    const deck = await requireOwnDeck(input.id);
    main = await prisma.$transaction((tx) => deleteDeckVersion(tx, { id: deck.id, ownerUserId: deck.ownerUserId }));
  } catch (error) { return problem(error); }
  revalidatePath("/decks/[deckId]", "page");
  if (input.viewing === input.id) redirect(deckToolHref(main, input.tool));
  return {};
}
