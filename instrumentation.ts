export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ prisma }, { startOwnedCardImages }, { startPaperCards }] = await Promise.all([
    import("./lib/prisma"), import("./lib/owned-card-images"), import("./lib/paper-cards"),
  ]);
  startOwnedCardImages(prisma);
  startPaperCards(prisma);
}
