import { accountNames } from "./account-names";
import { Prisma, type PrismaClient, UserRole } from "@prisma/client";
import { isAdminUser } from "./auth-policy";

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "user"
  );
}

async function ensureOwnerForUser(
  db: Pick<Prisma.TransactionClient, "player">,
  displayName: string,
  active: boolean,
) {
  const base = slugify(displayName);
  let name = base;
  let suffix = 1;
  while (await db.player.findUnique({ where: { name } }))
    name = `${base}-${suffix++}`;
  const player = await db.player.create({
    data: { name, displayName, active },
  });
  return player.id;
}

type AccountEdit = {
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  forcePasswordChange: boolean;
};

const accountAccess = {
  id: true, username: true, role: true, isActive: true, forcePasswordChange: true, playerId: true,
} satisfies Prisma.UserSelect;

export function updateAdminAccount(db: PrismaClient, actorId: string, targetId: string, edit: AccountEdit) {
  return saveAccount(db, actorId, edit, { targetId });
}

export function createAdminAccount(db: PrismaClient, actorId: string, edit: AccountEdit, passwordHash: string) {
  return saveAccount(db, actorId, edit, { passwordHash });
}

async function saveAccount(
  db: PrismaClient, actorId: string, input: AccountEdit,
  operation: { targetId: string } | { passwordHash: string },
): Promise<string> {
  const names = accountNames(input);
  if ("error" in names) return names.error;
  const edit = { ...input, ...names.value };
  try {
    return await db.$transaction(async tx => {
      // Share the provisioning lock so concurrent creates and edits cannot both
      // claim one login identifier, even across the username and email columns.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(734021, 1)::text`;
      const actor = await tx.user.findUnique({ where: { id: actorId }, select: accountAccess });
      if (!actor?.isActive || actor.forcePasswordChange || !isAdminUser(actor))
        return "Active administrator access is required to save an account.";
      let existingPlayerId: string | null = null;
      if ("targetId" in operation) {
        const { targetId } = operation;
        const target = await tx.user.findUnique({ where: { id: targetId }, select: accountAccess });
        if (!target) return "This account is no longer available.";
        if (targetId === actorId && !edit.isActive)
          return "You cannot deactivate your own account. Ask another active administrator to make this change.";
        if (target.isActive && !target.forcePasswordChange && isAdminUser(target) &&
            (!edit.isActive || edit.forcePasswordChange || !isAdminUser(edit))) {
          const other = await tx.user.findFirst({ where: {
            id: { not: targetId }, role: UserRole.ADMIN, isActive: true, forcePasswordChange: false,
          }, select: { id: true } });
          if (!other)
            return "Keep at least one active administrator who can use admin tools. Have another administrator complete sign-in first.";
        }
        existingPlayerId = target.playerId;
      }

      const identifiers = edit.email ? [edit.username, edit.email] : [edit.username];
      const duplicate = await tx.user.findFirst({
        where: {
          ...("targetId" in operation ? { id: { not: operation.targetId } } : {}),
          OR: identifiers.flatMap(value => [
            { username: { equals: value, mode: Prisma.QueryMode.insensitive } },
            { email: { equals: value, mode: Prisma.QueryMode.insensitive } },
          ]),
        },
        select: { id: true },
      });
      if (duplicate) return "A user with that username or email already exists.";
      const owner = await tx.player.findUnique({ where: { displayName: edit.displayName }, select: { id: true } });
      if (owner && owner.id !== existingPlayerId) return "Another inventory owner already uses that display name.";

      const playerId = existingPlayerId ?? await ensureOwnerForUser(tx, edit.displayName, edit.isActive);
      if ("passwordHash" in operation) {
        await tx.user.create({ data: { ...edit, playerId, passwordHash: operation.passwordHash } });
      } else {
        await tx.user.update({ where: { id: operation.targetId }, data: {
          ...edit, playerId, authSessions: { deleteMany: {} },
        } });
        if (existingPlayerId)
          await tx.player.update({ where: { id: playerId }, data: { displayName: edit.displayName, active: edit.isActive } });
      }
      return "";
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    // Catch only after PostgreSQL has rolled back all writes, including sessions.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      return "That username, email or display name is already in use. Choose another and try again.";
    throw error;
  }
}
