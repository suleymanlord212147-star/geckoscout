import { NextRequest, NextResponse } from "next/server";
import { toolCoinGeckoSimple, toolTrendingPools } from "@/lib/agent-tools";

export async function GET(req: NextRequest) {
  const minBuyPct = Number(req.nextUrl.searchParams.get("minBuyPct") || "55");
  const minLiquidity = Number(req.nextUrl.searchParams.get("minLiquidity") || "25000");

  try {
    const [cg, trending] = await Promise.all([
      toolCoinGeckoSimple(["solana", "jupiter-exchange-solana", "bonk"]),
      toolTrendingPools(),
    ]);

    const pools =
      (trending.evidence.pools as Array<{
        poolName: string;
        dex: string;
        priceUsd: number;
        reserveUsd: number;
        volume24h: number;
        change24h: number;
        buyPressure1hPct: number;
      }>) || [];

    const matched = pools.filter(
      (p) => p.buyPressure1hPct >= minBuyPct && p.reserveUsd >= minLiquidity
    );

    const cgData = cg.evidence as Record<string, { usd?: number; usd_24h_change?: number }>;

    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      solPriceUsd: cgData.solana?.usd ?? null,
      solChange24h: cgData.solana?.usd_24h_change ?? null,
      scannedPools: pools.length,
      alerts: matched.map((m) => ({
        title: `${m.poolName} (${m.dex})`,
        detail: `${m.buyPressure1hPct}% 1h buys · Liq $${Math.round(m.reserveUsd).toLocaleString("en-US")} · 24h ${
          m.change24h >= 0 ? "+" : ""
        }${m.change24h.toFixed(1)}%`,
        source: "GeckoTerminal Trending Pools",
      })),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Monitor tick failed." },
      { status: 500 }
    );
  }
}
