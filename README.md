# GeckoScout AI — Autonomous Solana Research & Monitoring Agent

**GeckoScout AI** is an autonomous multi-step Solana market & on-chain research agent grounded 100% in live CoinGecko API, GeckoTerminal DEX telemetry, and Solana Mainnet RPC data—with zero invented numbers.

> **Track:** AI Agents with CoinGecko Data (Long Tail Hackathon on Solana)

---

## Agent Architecture & Capabilities

1. **Autonomous Planning & Multi-Tool Execution (`/api/agent`)**
   - Parses any research prompt (token audit, side-by-side comparison, or trending pool scan), builds an execution plan, and runs live tool calls across CoinGecko, GeckoTerminal, and Solana RPC.
   - Displays every step in an inspectable **Execution Trace** with expandable raw JSON evidence.

2. **Zero-Hallucination Grounded Synthesis**
   - Every reported valuation, liquidity figure, order-flow metric, and on-chain authority check includes an explicit source badge (`CoinGecko Pro API`, `GeckoTerminal`, `Solana Mainnet RPC`) and a one-click **Copy Brief** export.

3. **Autonomous 30-Second Background Monitor (`/api/monitor`)**
   - Continuously scans trending Solana DEX pools against configurable `Min 1h Buy %` and `Min Liquidity ($)` thresholds and logs live matched alerts automatically.

---

## Screenshots

![GeckoScout AI Agent & Execution Trace](docs/screenshots/geckoscout-agent.png)

---

## How CoinGecko API Is Used

- **CoinGecko Pro / Analyst API (`/api/v3/simple/price`):** Fetches benchmark prices, 24h changes, and 24h volumes for `SOL`, `JUP`, `BONK`, and queried assets (`src/lib/agent-tools.ts`).
- **GeckoTerminal On-Chain API (`/api/v2/networks/solana/tokens/{mint}?include=top_pools` and `/trending_pools`):** Supplies live DEX pool liquidity, `1h` buy/sell transaction counts, and 24h volume for both on-demand research and the 30s autonomous monitor.

---

## How Solana Is Used

- **Solana Mainnet RPC (`@solana/web3.js`):**
  - `getSlot` + `getRecentPerformanceSamples`: Verifies live Solana TPS during every agent run.
  - `getParsedAccountInfo` + `getTokenSupply` + `getTokenLargestAccounts`: Audits `Mint Authority`, `Freeze Authority`, and **Top-5 Holder Concentration (%)** for any queried token.

---

## Local Setup

```bash
git clone https://github.com/suleymanlord212147-star/geckoscout.git
cd geckoscout
npm install
cp .env.example .env.local
```

Configure `.env.local` (works with public fallback or Analyst/Pro key):

```env
COINGECKO_API_KEY=your_key_here
COINGECKO_API_TYPE=pro
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
```

```bash
npm run dev
# or
npm run build && npm run start
```

---

## Data Attribution

- Market data: [Powered by CoinGecko API](https://www.coingecko.com/en/api)
- On-chain DEX pool data: [On-chain data provided by GeckoTerminal](https://www.geckoterminal.com)


---

## Latest Suite Upgrades (CoinGecko × Solana Intelligence Suite)
- **Multi-Agent Council Execution Pipeline:** Live 5-stage visual pipeline (`Planner Core → On-Chain Auditor → Flow Analyst → Market Oracle → Chief Strategist`) with per-tool latency telemetry (`ms`).
- **Session Mission Memory & Markdown Export:** Switch seamlessly between recent agent missions in session memory and export verified, source-cited reports as `.md` files.
- **Developer API & Webhook-Ready Exports:** Built-in `curl` integration snippet for `/api/agent` and one-click JSON signal export from the 30s Autonomous Monitor.
- **Cross-App Suite Links:** Direct navigation to [SolGuard](https://solguard-five.vercel.app/) and [SolPulse](https://solpulse-beta.vercel.app/).
