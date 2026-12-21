import { TradePullPage } from "@/components/TradePullPage";

export const dynamic = "force-dynamic";

export default async function TradePull({ params }: { params: Promise<{ tradeId: string }> }) {
  const { tradeId } = await params;
  return <TradePullPage tradeId={tradeId} />;
}
