"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deckToolHref } from "@/components/DeckToolsNav";
import { getAccessScope, requireLogin } from "@/lib/auth";
import { getDeckManagementPolicy } from "@/lib/deck-management-policy";
import { createDeckVersion, deleteDeckVersion, DeckVersionError, renameDeckVersion } from "@/lib/deck-versions";
import { makeVersionMain, wishForMissing, type SwitchChoices } from "@/lib/deck-version-switch";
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

export async function switchMainVersion(input: { id: string; choices: SwitchChoices }): Promise<{ error?: string }> {
  let main: string;
  try {
    const user = await requireLogin();
    const deck = await requireOwnDeck(input.id);
    const { revision, day, takeOut, putIn } = input.choices;
    const choices: SwitchChoices = {
      revision: String(revision), day: String(day), putIn: Array.isArray(putIn) ? putIn.map(String) : [],
      takeOut: Object.fromEntries(Object.entries(takeOut ?? {}).map(([id, place]) => [id, { locationId: String(place?.locationId ?? ""), section: String(place?.section ?? "") }])),
    };
    main = (await prisma.$transaction((tx) => makeVersionMain(tx, { versionId: deck.id, ownerUserId: deck.ownerUserId, actorUserId: user.id, choices }),
      { timeout: 60_000, maxWait: 10_000 })).mainId;
  } catch (error) {
    // The shared card-moving code explains its own refusals, such as copies promised in a trade.
    if (error instanceof Error && error.constructor === Error) return { error: error.message };
    return problem(error);
  }
  for (const path of ["/decks", "/inventory", "/locations", "/wishlist"]) revalidatePath(path);
  revalidatePath("/decks/[deckId]", "page");
  redirect(deckToolHref(main, "builder"));
}

export async function wishForVersionCards(input: { id: string }): Promise<{ error?: string; added?: number }> {
  try {
    const user = await requireLogin();
    const deck = await requireOwnDeck(input.id);
    if (deck.ownerUserId !== user.id) throw new DeckVersionError("You can only add to your own Wishlist.");
    if (deck.commanderLeagueDeck) throw new DeckVersionError("League decks are not part of the Wishlist.");
    const added = await prisma.$transaction((tx) => wishForMissing(tx, user.id, deck.id), { timeout: 30_000 });
    revalidatePath("/wishlist");
    return { added };
  } catch (error) { return problem(error); }
}
