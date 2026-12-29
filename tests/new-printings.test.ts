import assert from "node:assert/strict";
import test from "node:test";
import type { PrismaClient } from "@prisma/client";
import { addNewPrintings } from "../lib/new-printings";

const printing = (id: string, name: string) => ({ id, name, set: "sld", collector_number: id });
const db = { card: { findMany: async ({ where }: any) => where.scryfallId.in.filter((id: string) => id === "old").map((scryfallId: string) => ({ scryfallId })) } } as unknown as PrismaClient;
const found = (...data: unknown[]) => async () => ({ ok: true, data: { object: "list", data } }) as any;

test("only printings the site does not have are added, once", async () => {
  const saved: string[] = [];
  let searches = 0;
  const search = async () => { searches++; return found(printing("new", "Swarmyard"), printing("old", "Swarmyard"), printing("other", "Swarmyard Massacre"))(); };
  const save = async (card: any) => { saved.push(card.id); return {} as any; };
  const both = await Promise.all([addNewPrintings(db, "Swarmyard", search, save), addNewPrintings(db, "swarmyard", search, save)]);
  assert.deepEqual(both, [{ checked: true, added: 1 }, { checked: true, added: 1 }]);
  await addNewPrintings(db, "Swarmyard", search, save);
  assert.deepEqual([saved, searches], [["new"], 1]);
});

test("a failed check is reported and tried again", async () => {
  const fail = async () => ({ ok: false, error: {} }) as any;
  const save = async () => ({}) as any;
  assert.deepEqual(await addNewPrintings(db, "Squirrel Nest", fail, save), { checked: false, added: 0 });
  assert.deepEqual(await addNewPrintings(db, "Squirrel Nest", async () => { throw new Error("offline"); }, save), { checked: false, added: 0 });
  assert.deepEqual(await addNewPrintings(db, "Squirrel Nest", found(printing("new", "Squirrel Nest")), save), { checked: true, added: 1 });
});
