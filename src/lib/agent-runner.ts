import {
  toolCoinGeckoSimple,
  toolGeckoTerminalToken,
  toolSolanaNetworkPulse,
  toolSolanaTokenAudit,
  toolTrendingPools,
  type ToolTraceEntry,
} from "./agent-tools";

const KNOWN_MINTS: Record<string, { mint: string; cgId: string; symbol: string }> = {
  SOL: { mint: "So11111111111111111111111111111111111111112", cgId: "solana", symbol: "SOL" },
  SOLANA: { mint: "So11111111111111111111111111111111111111112", cgId: "solana", symbol: "SOL" },
  JUP: {
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    cgId: "jupiter-exchange-solana",
    symbol: "JUP",
  },
  JUPITER: {
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    cgId: "jupiter-exchange-solana",
    symbol: "JUP",
  },
  BONK: { mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", cgId: "bonk", symbol: "BONK" },
  WIF: {
    mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
    cgId: "dogwifcoin",
    symbol: "WIF",
  },
  PYTH: {
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    cgId: "pyth-network",
    symbol: "PYTH",
  },
  JTO: {
    mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
    cgId: "jito-governance-token",
    symbol: "JTO",
  },
  USDC: { mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", cgId: "usd-coin", symbol: "USDC" },
};

export interface GroundedFinding {
  label: string;
  value: string;
  source: string;
  tone: "positive" | "neutral" | "caution";
}

export interface AgentRunResult {
  prompt: string;
  mode: "compare" | "audit" | "trending_scan";
  plan: string[];
  trace: ToolTraceEntry[];
  findings: GroundedFinding[];
  briefMarkdown: string;
  completedAt: string;
}

function fmtUsd(v: number): string {
  if (!Number.isFinite(v) || v <= 0) return "$0";
  if (v >= 1_000_000_000) return `$${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000) return `$${(v / 1_000).toFixed(1)}K`;
  if (v >= 1) return `$${v.toFixed(2)}`;
  return `$${v.toFixed(6)}`;
}

export async function runAutonomousAgent(rawPrompt: string): Promise<AgentRunResult> {
  const prompt = rawPrompt.trim() || "Scan trending Solana pools for organic accumulation";
  const upper = prompt.toUpperCase();

  // Detect Solana mint addresses or known symbols mentioned in prompt
  const base58Matches = prompt.match(/\b[1-9A-HJ-NP-Za-km-z]{32,44}\b/g) || [];
  const symbolMatches = Object.keys(KNOWN_MINTS).filter((k) =>
    new RegExp(`\\b${k}\\b`, "i").test(upper)
  );

  const uniqueTargets: Array<{ mint: string; cgId?: string; symbol: string }> = [];
  for (const m of base58Matches) {
    if (!uniqueTargets.some((t) => t.mint === m)) {
      uniqueTargets.push({ mint: m, symbol: `${m.slice(0, 4)}…${m.slice(-4)}` });
    }
  }
  for (const sym of symbolMatches) {
    const info = KNOWN_MINTS[sym];
    if (!uniqueTargets.some((t) => t.mint === info.mint)) {
      uniqueTargets.push(info);
    }
  }

  const isCompare = uniqueTargets.length >= 2 || /\b(vs|compare)\b/i.test(prompt);
  const mode: AgentRunResult["mode"] =
    uniqueTargets.length >= 2 && isCompare
      ? "compare"
      : uniqueTargets.length === 1
      ? "audit"
      : "trending_scan";

  const trace: ToolTraceEntry[] = [];
  const findings: GroundedFinding[] = [];
  const plan: string[] = [];

  if (mode === "compare") {
    const [a, b] = uniqueTargets;
    plan.push(
      `1. Fetch live Solana RPC network pulse`,
      `2. Inspect ${a.symbol} on GeckoTerminal & Solana RPC`,
      `3. Inspect ${b.symbol} on GeckoTerminal & Solana RPC`,
      `4. Compare liquidity, 24h volume, 1h buy pressure & authority status`
    );

    const [net, gtA, rpcA, gtB, rpcB] = await Promise.all([
      toolSolanaNetworkPulse(),
      toolGeckoTerminalToken(a.mint),
      toolSolanaTokenAudit(a.mint),
      toolGeckoTerminalToken(b.mint),
      toolSolanaTokenAudit(b.mint),
    ]);
    [net, gtA, rpcA, gtB, rpcB].forEach((t, i) => trace.push({ ...t, step: i + 1 }));

    const evA = gtA.evidence as { priceUsd?: number; reserveUsd?: number; volume24h?: number; change24h?: number; buys1h?: number; sells1h?: number };
    const evB = gtB.evidence as { priceUsd?: number; reserveUsd?: number; volume24h?: number; change24h?: number; buys1h?: number; sells1h?: number };
    const rA = rpcA.evidence as { mintAuthority?: string | null; top5HolderPct?: number | null };
    const rB = rpcB.evidence as { mintAuthority?: string | null; top5HolderPct?: number | null };

    findings.push(
      {
        label: `${a.symbol} Market & Liquidity`,
        value: `${fmtUsd(evA.priceUsd || 0)} · Liq ${fmtUsd(evA.reserveUsd || 0)} · 24h Vol ${fmtUsd(evA.volume24h || 0)}`,
        source: "GeckoTerminal Token Pools",
        tone: "neutral",
      },
      {
        label: `${b.symbol} Market & Liquidity`,
        value: `${fmtUsd(evB.priceUsd || 0)} · Liq ${fmtUsd(evB.reserveUsd || 0)} · 24h Vol ${fmtUsd(evB.volume24h || 0)}`,
        source: "GeckoTerminal Token Pools",
        tone: "neutral",
      },
      {
        label: "On-Chain Authority & Top-5 Holders",
        value: `${a.symbol} MintAuth: ${rA.mintAuthority ? "Active" : "Revoked"} (${
          rA.top5HolderPct ?? "N/A"
        }%) vs ${b.symbol} MintAuth: ${rB.mintAuthority ? "Active" : "Revoked"} (${
          rB.top5HolderPct ?? "N/A"
        }%)`,
        source: "Solana Mainnet RPC",
        tone: "positive",
      }
    );

    const winner = (evA.reserveUsd || 0) >= (evB.reserveUsd || 0) ? a.symbol : b.symbol;
    const briefMarkdown = [
      `Agent Comparison Report: ${a.symbol} vs ${b.symbol}`,
      `• ${a.symbol}: ${fmtUsd(evA.priceUsd || 0)} (${(evA.change24h || 0).toFixed(2)}% 24h) | Liquidity ${fmtUsd(evA.reserveUsd || 0)} | 1h ${evA.buys1h ?? 0}B/${evA.sells1h ?? 0}S`,
      `• ${b.symbol}: ${fmtUsd(evB.priceUsd || 0)} (${(evB.change24h || 0).toFixed(2)}% 24h) | Liquidity ${fmtUsd(evB.reserveUsd || 0)} | 1h ${evB.buys1h ?? 0}B/${evB.sells1h ?? 0}S`,
      `• Deeper DEX liquidity leader: ${winner} (every metric directly cited from GeckoTerminal & Solana RPC).`,
    ].join("\n");

    return { prompt, mode, plan, trace, findings, briefMarkdown, completedAt: new Date().toISOString() };
  }

  if (mode === "audit") {
    const target = uniqueTargets[0];
    plan.push(
      `1. Verify Solana Mainnet TPS & slot health`,
      `2. Query CoinGecko & GeckoTerminal market + 1h order flow for ${target.symbol}`,
      `3. Inspect Solana Mint/Freeze Authority & Top-5 Holder concentration`,
      `4. Synthesize grounded risk & momentum report`
    );

    const tasks: Array<Promise<ToolTraceEntry>> = [
      toolSolanaNetworkPulse(),
      toolGeckoTerminalToken(target.mint),
      toolSolanaTokenAudit(target.mint),
    ];
    if (target.cgId) {
      tasks.push(toolCoinGeckoSimple([target.cgId]));
    }
    const results = await Promise.all(tasks);
    results.forEach((t, i) => trace.push({ ...t, step: i + 1 }));

    const gt = results[1].evidence as {
      name?: string;
      symbol?: string;
      priceUsd?: number;
      change24h?: number;
      reserveUsd?: number;
      volume24h?: number;
      buys1h?: number;
      sells1h?: number;
      topDex?: string;
    };
    const rpc = results[2].evidence as {
      mintAuthority?: string | null;
      freezeAuthority?: string | null;
      top5HolderPct?: number | null;
    };

    const totalTx = (gt.buys1h || 0) + (gt.sells1h || 0);
    const buyPct = totalTx > 0 ? Math.round(((gt.buys1h || 0) / totalTx) * 100) : 50;

    findings.push(
      {
        label: "Live Market Valuation",
        value: `${fmtUsd(gt.priceUsd || 0)} (${(gt.change24h || 0) >= 0 ? "+" : ""}${(
          gt.change24h || 0
        ).toFixed(2)}% 24h) on ${gt.topDex || "Solana DEX"}`,
        source: "GeckoTerminal + CoinGecko API",
        tone: (gt.change24h || 0) >= 0 ? "positive" : "neutral",
      },
      {
        label: "Liquidity & 1h Order Flow",
        value: `Liq ${fmtUsd(gt.reserveUsd || 0)} · 24h Vol ${fmtUsd(gt.volume24h || 0)} · ${buyPct}% 1h Buy Pressure (${
          gt.buys1h || 0
        }B/${gt.sells1h || 0}S)`,
        source: "GeckoTerminal Pool Telemetry",
        tone: buyPct >= 55 ? "positive" : "neutral",
      },
      {
        label: "Solana On-Chain Authorities",
        value: `Mint: ${rpc.mintAuthority ? "Active" : "Revoked"} · Freeze: ${
          rpc.freezeAuthority ? "Active" : "Disabled"
        }${rpc.top5HolderPct !== null && rpc.top5HolderPct !== undefined ? ` · Top-5 Holders: ${rpc.top5HolderPct}%` : ""}`,
        source: "Solana Mainnet RPC",
        tone: rpc.mintAuthority || rpc.freezeAuthority ? "caution" : "positive",
      }
    );

    const briefMarkdown = [
      `Agent Audit Report: ${gt.name || target.symbol} (${gt.symbol || target.symbol})`,
      `• Price: ${fmtUsd(gt.priceUsd || 0)} (${(gt.change24h || 0).toFixed(2)}% 24h) | Liquidity: ${fmtUsd(gt.reserveUsd || 0)}`,
      `• 1h Order Flow: ${buyPct}% Buys (${gt.buys1h || 0} buys / ${gt.sells1h || 0} sells)`,
      `• Solana RPC: Mint Authority ${rpc.mintAuthority ? "Active" : "Revoked"}, Freeze Authority ${
        rpc.freezeAuthority ? "Active" : "Disabled"
      }`,
    ].join("\n");

    return { prompt, mode, plan, trace, findings, briefMarkdown, completedAt: new Date().toISOString() };
  }

  // Default: Autonomous Trending Solana Scanner
  plan.push(
    "1. Check Solana Mainnet TPS & slot latency",
    "2. Fetch CoinGecko benchmark prices (SOL, JUP, BONK)",
    "3. Scan live trending Solana DEX pools via GeckoTerminal",
    "4. Rank pools by liquidity & 1h buyer accumulation with zero invented numbers"
  );

  const [net, cgBench, trending] = await Promise.all([
    toolSolanaNetworkPulse(),
    toolCoinGeckoSimple(["solana", "jupiter-exchange-solana", "bonk"]),
    toolTrendingPools(),
  ]);
  [net, cgBench, trending].forEach((t, i) => trace.push({ ...t, step: i + 1 }));

  const pools = (trending.evidence.pools as Array<{
    poolName: string;
    dex: string;
    priceUsd: number;
    reserveUsd: number;
    volume24h: number;
    change24h: number;
    buyPressure1hPct: number;
  }>) || [];

  const strongest = [...pools].sort((a, b) => b.buyPressure1hPct - a.buyPressure1hPct)[0];
  const deepest = [...pools].sort((a, b) => b.reserveUsd - a.reserveUsd)[0];

  const cgData = cgBench.evidence as Record<string, { usd?: number; usd_24h_change?: number }>;
  const solUsd = cgData.solana?.usd ?? 0;

  findings.push(
    {
      label: "Solana Benchmark & Network",
      value: `SOL $${solUsd.toFixed(2)} (${(cgData.solana?.usd_24h_change ?? 0).toFixed(2)}% 24h) · ${
        (net.evidence.tps as number | null) ?? "—"
      } TPS`,
      source: "CoinGecko Pro API + Solana RPC",
      tone: "neutral",
    },
    ...(strongest
      ? [
          {
            label: "Highest 1h Buy Pressure",
            value: `${strongest.poolName} (${strongest.dex}) — ${strongest.buyPressure1hPct}% Buys · Liq ${fmtUsd(
              strongest.reserveUsd
            )}`,
            source: "GeckoTerminal Trending Pools",
            tone: "positive" as const,
          },
        ]
      : []),
    ...(deepest
      ? [
          {
            label: "Deepest Trending Liquidity",
            value: `${deepest.poolName} — Liq ${fmtUsd(deepest.reserveUsd)} · 24h Vol ${fmtUsd(deepest.volume24h)}`,
            source: "GeckoTerminal Trending Pools",
            tone: "positive" as const,
          },
        ]
      : [])
  );

  const briefMarkdown = [
    `Autonomous Solana Market Scan (${pools.length} live pools analyzed)`,
    `• SOL Benchmark: $${solUsd.toFixed(2)} | Network: ${(net.evidence.tps as number | null) ?? "—"} TPS`,
    strongest
      ? `• Top 1h Accumulation: ${strongest.poolName} (${strongest.buyPressure1hPct}% buys, Liq ${fmtUsd(strongest.reserveUsd)})`
      : "",
    deepest ? `• Deepest Liquidity: ${deepest.poolName} (${fmtUsd(deepest.reserveUsd)} reserve)` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return { prompt, mode, plan, trace, findings, briefMarkdown, completedAt: new Date().toISOString() };
}
