import { Connection, PublicKey } from "@solana/web3.js";

const PUBLIC_CG_BASE = "https://api.coingecko.com/api/v3";
const PRO_CG_BASE = "https://pro-api.coingecko.com/api/v3";
const GECKOTERMINAL_BASE = "https://api.geckoterminal.com/api/v2";
const DEFAULT_RPC = "https://api.mainnet-beta.solana.com";

export interface ToolTraceEntry {
  step: number;
  toolName: string;
  endpoint: string;
  durationMs: number;
  status: "ok" | "fallback" | "error";
  summary: string;
  evidence: Record<string, unknown>;
}

function getCoinGeckoConfig(): { baseUrl: string; headers: Record<string, string> } {
  const key = process.env.COINGECKO_API_KEY?.trim() || "";
  const type = (process.env.COINGECKO_API_TYPE?.trim() || "pro").toLowerCase();
  if (!key) return { baseUrl: PUBLIC_CG_BASE, headers: {} };
  if (type === "pro") return { baseUrl: PRO_CG_BASE, headers: { "x-cg-pro-api-key": key } };
  return { baseUrl: PUBLIC_CG_BASE, headers: { "x-cg-demo-api-key": key } };
}

export async function callCoinGecko(path: string): Promise<{ data: unknown; source: string }> {
  const { baseUrl, headers } = getCoinGeckoConfig();
  const res = await fetch(`${baseUrl}${path}`, { headers: { Accept: "application/json", ...headers } });
  if (res.ok) {
    return { data: await res.json(), source: `${baseUrl}${path}` };
  }
  if (baseUrl !== PUBLIC_CG_BASE) {
    const fb = await fetch(`${PUBLIC_CG_BASE}${path}`, { headers: { Accept: "application/json" } });
    if (fb.ok) return { data: await fb.json(), source: `${PUBLIC_CG_BASE}${path}` };
  }
  throw new Error(`CoinGecko HTTP ${res.status}`);
}

export async function callGeckoTerminal(path: string): Promise<{ data: unknown; source: string }> {
  const { baseUrl, headers } = getCoinGeckoConfig();
  if (baseUrl === PRO_CG_BASE) {
    try {
      const proRes = await fetch(`${PRO_CG_BASE}/onchain${path}`, {
        headers: { Accept: "application/json", ...headers },
        next: { revalidate: 20 },
      });
      if (proRes.ok) {
        return { data: await proRes.json(), source: `${PRO_CG_BASE}/onchain${path}` };
      }
    } catch {
      // Fallback to public GeckoTerminal below
    }
  }
  const res = await fetch(`${GECKOTERMINAL_BASE}${path}`, {
    headers: { Accept: "application/json;version=20230302" },
    next: { revalidate: 20 },
  });
  if (!res.ok) throw new Error(`GeckoTerminal HTTP ${res.status}`);
  return { data: await res.json(), source: `${GECKOTERMINAL_BASE}${path}` };
}

export async function toolSolanaNetworkPulse(): Promise<ToolTraceEntry> {
  const t0 = Date.now();
  const rpcUrl = process.env.SOLANA_RPC_URL?.trim() || DEFAULT_RPC;
  try {
    const conn = new Connection(rpcUrl, "confirmed");
    const [slot, samples] = await Promise.all([conn.getSlot(), conn.getRecentPerformanceSamples(1)]);
    const s = samples[0];
    const tps =
      s && Number(s.samplePeriodSecs) > 0
        ? Math.round(Number(s.numTransactions) / Number(s.samplePeriodSecs))
        : null;
    return {
      step: 0,
      toolName: "solana_rpc.getPerformance",
      endpoint: "Solana Mainnet RPC (getSlot + getRecentPerformanceSamples)",
      durationMs: Date.now() - t0,
      status: "ok",
      summary: `Live Solana slot ${Number(slot).toLocaleString("en-US")} · ${tps ?? "—"} TPS`,
      evidence: { slot: Number(slot), tps },
    };
  } catch (err) {
    return {
      step: 0,
      toolName: "solana_rpc.getPerformance",
      endpoint: "Solana Mainnet RPC",
      durationMs: Date.now() - t0,
      status: "error",
      summary: err instanceof Error ? err.message : "RPC error",
      evidence: {},
    };
  }
}

export async function toolSolanaTokenAudit(mint: string): Promise<ToolTraceEntry> {
  const t0 = Date.now();
  const rpcUrl = process.env.SOLANA_RPC_URL?.trim() || DEFAULT_RPC;
  const WRAPPED_SOL = "So11111111111111111111111111111111111111112";
  if (mint === WRAPPED_SOL) {
    return {
      step: 0,
      toolName: "solana_rpc.inspectMint",
      endpoint: "Solana Mainnet RPC (Native SOL)",
      durationMs: Date.now() - t0,
      status: "ok",
      summary: "Native SOL (Wrapped SOL Mint) — Mint/Freeze authority disabled.",
      evidence: { mint, mintAuthority: null, freezeAuthority: null, program: "Native SOL" },
    };
  }

  try {
    const conn = new Connection(rpcUrl, "confirmed");
    const pk = new PublicKey(mint);
    const [parsedInfo, supplyRes, largestRes] = await Promise.all([
      conn.getParsedAccountInfo(pk),
      conn.getTokenSupply(pk).catch(() => null),
      conn.getTokenLargestAccounts(pk).catch(() => null),
    ]);

    let mintAuthority: string | null = null;
    let freezeAuthority: string | null = null;
    if (parsedInfo.value && typeof parsedInfo.value.data === "object" && "parsed" in parsedInfo.value.data) {
      const info = (parsedInfo.value.data as { parsed?: { info?: { mintAuthority?: string | null; freezeAuthority?: string | null } } }).parsed?.info;
      mintAuthority = info?.mintAuthority ?? null;
      freezeAuthority = info?.freezeAuthority ?? null;
    }

    const totalSupply = supplyRes?.value?.uiAmount ?? null;
    const top5Pct =
      totalSupply && totalSupply > 0 && largestRes?.value
        ? Number(
            largestRes.value
              .slice(0, 5)
              .reduce((acc, item) => acc + ((item.uiAmount ?? 0) / totalSupply) * 100, 0)
              .toFixed(2)
          )
        : null;

    return {
      step: 0,
      toolName: "solana_rpc.inspectMint",
      endpoint: "Solana Mainnet RPC (getParsedAccountInfo + getTokenLargestAccounts)",
      durationMs: Date.now() - t0,
      status: "ok",
      summary: `MintAuth: ${mintAuthority ? "Active" : "Revoked"} | FreezeAuth: ${
        freezeAuthority ? "Active" : "Disabled"
      } | Top-5 Holders: ${top5Pct !== null ? `${top5Pct}%` : "N/A"}`,
      evidence: { mint, mintAuthority, freezeAuthority, totalSupply, top5HolderPct: top5Pct },
    };
  } catch (err) {
    return {
      step: 0,
      toolName: "solana_rpc.inspectMint",
      endpoint: "Solana Mainnet RPC",
      durationMs: Date.now() - t0,
      status: "error",
      summary: err instanceof Error ? err.message : "Failed to inspect mint",
      evidence: { mint },
    };
  }
}

export async function toolGeckoTerminalToken(mint: string): Promise<ToolTraceEntry> {
  const t0 = Date.now();
  try {
    const path = `/networks/solana/tokens/${encodeURIComponent(mint)}?include=top_pools`;
    const { data, source } = await callGeckoTerminal(path);
    const typed = data as {
      data?: {
        attributes?: {
          name?: string;
          symbol?: string;
          price_usd?: string;
          fdv_usd?: string;
          market_cap_usd?: string;
          total_reserve_in_usd?: string;
          volume_usd?: { h24?: string };
          coingecko_coin_id?: string;
        };
      };
      included?: Array<{
        attributes?: {
          name?: string;
          price_change_percentage?: { h1?: string; h24?: string };
          transactions?: { h1?: { buys?: number; sells?: number } };
        };
        relationships?: { dex?: { data?: { id?: string } } };
      }>;
    };

    const attr = typed.data?.attributes;
    const pool = typed.included?.[0];
    const priceUsd = Number(attr?.price_usd || 0);
    const reserveUsd = Number(attr?.total_reserve_in_usd || 0);
    const volume24h = Number(attr?.volume_usd?.h24 || 0);
    const change24h = Number(pool?.attributes?.price_change_percentage?.h24 || 0);
    const buys1h = pool?.attributes?.transactions?.h1?.buys ?? 0;
    const sells1h = pool?.attributes?.transactions?.h1?.sells ?? 0;

    return {
      step: 0,
      toolName: "geckoterminal.tokenPools",
      endpoint: source,
      durationMs: Date.now() - t0,
      status: "ok",
      summary: `${attr?.symbol || "Token"} $${priceUsd < 0.01 ? priceUsd.toFixed(6) : priceUsd.toFixed(4)} (${
        change24h >= 0 ? "+" : ""
      }${change24h.toFixed(2)}% 24h) · Liq $${Math.round(reserveUsd).toLocaleString("en-US")}`,
      evidence: {
        name: attr?.name,
        symbol: attr?.symbol,
        coingeckoCoinId: attr?.coingecko_coin_id || null,
        priceUsd,
        change24h,
        reserveUsd,
        volume24h,
        buys1h,
        sells1h,
        topDex: pool?.relationships?.dex?.data?.id || "solana",
      },
    };
  } catch (err) {
    return {
      step: 0,
      toolName: "geckoterminal.tokenPools",
      endpoint: `${GECKOTERMINAL_BASE}/networks/solana/tokens/${mint}`,
      durationMs: Date.now() - t0,
      status: "error",
      summary: err instanceof Error ? err.message : "GeckoTerminal error",
      evidence: { mint },
    };
  }
}

export async function toolTrendingPools(): Promise<ToolTraceEntry> {
  const t0 = Date.now();
  try {
    const path = "/networks/solana/trending_pools?include=base_token&page=1";
    const { data, source } = await callGeckoTerminal(path);
    const typed = data as {
      data?: Array<{
        attributes?: {
          address?: string;
          name?: string;
          base_token_price_usd?: string;
          reserve_in_usd?: string;
          volume_usd?: { h24?: string };
          price_change_percentage?: { h1?: string; h24?: string };
          transactions?: { h1?: { buys?: number; sells?: number } };
        };
        relationships?: { dex?: { data?: { id?: string } }; base_token?: { data?: { id?: string } } };
      }>;
    };

    const topPools = (typed.data || []).slice(0, 6).map((p) => {
      const a = p.attributes;
      const buys = a?.transactions?.h1?.buys ?? 0;
      const sells = a?.transactions?.h1?.sells ?? 0;
      const totalTx = buys + sells;
      const buyPct = totalTx > 0 ? Math.round((buys / totalTx) * 100) : 50;
      return {
        poolName: a?.name || "Pool",
        dex: p.relationships?.dex?.data?.id || "solana",
        priceUsd: Number(a?.base_token_price_usd || 0),
        reserveUsd: Number(a?.reserve_in_usd || 0),
        volume24h: Number(a?.volume_usd?.h24 || 0),
        change24h: Number(a?.price_change_percentage?.h24 || 0),
        buyPressure1hPct: buyPct,
      };
    });

    return {
      step: 0,
      toolName: "geckoterminal.trendingPools",
      endpoint: source,
      durationMs: Date.now() - t0,
      status: "ok",
      summary: `Scanned ${topPools.length} live trending Solana DEX pools`,
      evidence: { pools: topPools },
    };
  } catch (err) {
    return {
      step: 0,
      toolName: "geckoterminal.trendingPools",
      endpoint: `${GECKOTERMINAL_BASE}/networks/solana/trending_pools`,
      durationMs: Date.now() - t0,
      status: "error",
      summary: err instanceof Error ? err.message : "Trending error",
      evidence: {},
    };
  }
}

export async function toolCoinGeckoSimple(coinIds: string[]): Promise<ToolTraceEntry> {
  const t0 = Date.now();
  const path = `/simple/price?ids=${encodeURIComponent(
    coinIds.join(",")
  )}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`;
  try {
    const { data, source } = await callCoinGecko(path);
    return {
      step: 0,
      toolName: "coingecko.simplePrice",
      endpoint: source,
      durationMs: Date.now() - t0,
      status: "ok",
      summary: `Fetched verified CoinGecko prices for ${coinIds.join(", ")}`,
      evidence: data as Record<string, unknown>,
    };
  } catch (err) {
    return {
      step: 0,
      toolName: "coingecko.simplePrice",
      endpoint: path,
      durationMs: Date.now() - t0,
      status: "error",
      summary: err instanceof Error ? err.message : "CoinGecko error",
      evidence: {},
    };
  }
}
