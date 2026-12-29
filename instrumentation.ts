export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ prisma }, { startOwnedCardImages }] = await Promise.all([import("./lib/prisma"), import("./lib/owned-card-images")]);
  startOwnedCardImages(prisma);
}
