"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  History,
  Play,
  Radar,
  RefreshCw,
  Terminal,
} from "lucide-react";
import AgentPipelineGraph from "@/components/AgentPipelineGraph";
import ScoutGuideModal, { SCOUT_TOUR_KEY, ScoutGuideButton } from "@/components/ScoutGuideModal";

interface AgentResponse {
  prompt: string;
  mode: string;
  plan: string[];
  trace: Array<{
    step: number;
    toolName: string;
    endpoint: string;
    durationMs: number;
    status: string;
    summary: string;
    evidence: Record<string, unknown>;
  }>;
  findings: Array<{
    label: string;
    value: string;
    source: string;
    tone: "positive" | "neutral" | "caution";
  }>;
  briefMarkdown: string;
  completedAt: string;
  error?: string;
}

interface MonitorResponse {
  checkedAt: string;
  solPriceUsd: number | null;
  solChange24h: number | null;
  scannedPools: number;
  alerts: Array<{ title: string; detail: string; source: string }>;
}

const MISSIONS = [
  "Scan trending Solana pools for organic accumulation",
  "Audit JUP liquidity, 1h order flow & Solana authority",
  "Compare BONK vs WIF DEX liquidity and holder concentration",
  "Audit SOL network TPS and market health",
];

export default function HomePage() {
  const [prompt, setPrompt] = useState(MISSIONS[0]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<AgentResponse | null>(null);
  const [history, setHistory] = useState<AgentResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [monitorActive, setMonitorActive] = useState(true);
  const [minBuyPct, setMinBuyPct] = useState(55);
  const [minLiquidity, setMinLiquidity] = useState(25000);
  const [monitorData, setMonitorData] = useState<MonitorResponse | null>(null);

  const [tourOpen, setTourOpen] = useState(false);
  const [tourStep, setTourStep] = useState(0);

  const runMission = useCallback(async (targetPrompt: string) => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: targetPrompt }),
      });
      const json = (await res.json()) as AgentResponse;
      if (!res.ok) {
        setError(json.error || "Agent run failed.");
      } else {
        setResult(json);
        setHistory((prev) =>
          [json, ...prev.filter((item) => item.prompt !== json.prompt)].slice(0, 5)
        );
      }
    } catch {
      setError("Network error while running agent.");
    } finally {
      setRunning(false);
    }
  }, []);

  const tickMonitor = useCallback(async () => {
    try {
      const res = await fetch(`/api/monitor?minBuyPct=${minBuyPct}&minLiquidity=${minLiquidity}`);
      if (res.ok) {
        setMonitorData((await res.json()) as MonitorResponse);
      }
    } catch {
      // Keep previous monitor snapshot
    }
  }, [minBuyPct, minLiquidity]);

  useEffect(() => {
    runMission(MISSIONS[0]);
    if (typeof window !== "undefined") {
      try {
        if (!window.localStorage.getItem(SCOUT_TOUR_KEY)) {
          setTourOpen(true);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [runMission]);

  useEffect(() => {
    if (!monitorActive) return;
    tickMonitor();
    const timer = setInterval(tickMonitor, 30_000);
    return () => clearInterval(timer);
  }, [monitorActive, tickMonitor]);

  function closeTour() {
    setTourOpen(false);
    setTourStep(0);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SCOUT_TOUR_KEY, "1");
      } catch {
        // Ignore storage errors
      }
    }
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#070812] text-slate-100">
      {/* Ambient Cyber Grid & Neural Glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="cyber-grid-bg absolute inset-0 opacity-75" />
        <div className="animate-float-slow absolute -left-32 -top-28 h-96 w-96 rounded-full bg-violet-500/15 blur-[125px]" />
        <div className="animate-float-slow absolute -right-32 top-1/3 h-96 w-96 rounded-full bg-cyan-500/10 blur-[130px]" />
      </div>

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-[#0b0d1b]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-cyan-400 text-slate-950 shadow-lg shadow-violet-500/20">
              <Bot className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-white">GeckoScout AI</h1>
                <span className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-300">
                  Autonomous Solana Research Agent
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Multi-step tool planning · 100% source-cited CoinGecko & Solana RPC evidence · 30s background monitor
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {monitorData?.solPriceUsd && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                SOL ${monitorData.solPriceUsd.toFixed(2)}
              </span>
            )}
            <a
              href="https://solguard-five.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-medium text-emerald-300 transition hover:bg-emerald-500/20 sm:inline-flex"
            >
              SolGuard ↗
            </a>
            <a
              href="https://solpulse-beta.vercel.app/"
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 font-medium text-cyan-300 transition hover:bg-cyan-500/20 sm:inline-flex"
            >
              SolPulse ↗
            </a>
            <ScoutGuideButton
              onClick={() => {
                setTourStep(0);
                setTourOpen(true);
              }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1680px] space-y-6 px-4 py-6">
        {/* Agent Mission Prompt Box */}
        <div
          id="tour-scout-prompt"
          className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-xl backdrop-blur"
        >
          <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-800/70 pb-3">
            <div className="flex items-center gap-3">
              {/* Animated Orbital AI Core */}
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
                <div
                  className={`absolute inset-0 rounded-full border border-dashed border-violet-400/50 ${
                    running ? "animate-orbit-fast" : "animate-orbit"
                  }`}
                />
                <div className="animate-orbit-reverse absolute inset-1 rounded-full border border-cyan-400/40" />
                <div
                  className={`h-3 w-3 rounded-full bg-gradient-to-tr from-violet-400 to-cyan-300 shadow-[0_0_12px_rgba(167,139,250,0.8)] ${
                    running ? "animate-ping" : "animate-pulse"
                  }`}
                />
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                  {running ? "Neural Planner Active · Querying Live Tools..." : "Autonomous Core Ready"}
                </div>
                <div className="text-[11px] text-slate-400">
                  Solana RPC + CoinGecko Analyst API + GeckoTerminal Pools
                </div>
              </div>
            </div>
            <span className="hidden rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-[11px] font-medium text-violet-200 sm:inline-flex">
              Multi-Step Tool Execution
            </span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runMission(prompt);
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask the agent to audit any Solana token, compare two tokens, or scan trending pools..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white placeholder-slate-500 outline-none focus:border-violet-400"
            />
            <button
              type="submit"
              disabled={running}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-60"
            >
              <Play className="h-4 w-4" /> {running ? "Agent Running..." : "Run Agent"}
            </button>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Agent missions:</span>
            {MISSIONS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setPrompt(m);
                  runMission(m);
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                  prompt === m
                    ? "border-violet-400/60 bg-violet-500/15 text-violet-200"
                    : "border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Live Multi-Agent Council Pipeline */}
        <AgentPipelineGraph running={running} trace={result?.trace || []} />

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Grounded Report + Tool Trace */}
          <div id="tour-scout-trace" className="space-y-6 lg:col-span-8">
            {result && (
              <>
                {/* Findings & Cited Sources */}
                <div className="glass-panel animate-fade-up rounded-2xl border border-slate-800 bg-slate-900/75 p-5 backdrop-blur">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                        Verified Agent Synthesis · Zero Invented Numbers
                      </span>
                      <h2 className="mt-0.5 text-lg font-bold text-white">{result.prompt}</h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                        <span>{result.trace.length} live tool calls</span>
                        <span>·</span>
                        <span>
                          {result.trace.reduce((acc, t) => acc + (t.durationMs || 0), 0)}ms total latency
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(result.briefMarkdown);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-200 hover:bg-violet-500/20"
                      >
                        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copied ? "Copied Brief" : "Copy Brief"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([result.briefMarkdown], {
                            type: "text/markdown;charset=utf-8",
                          });
                          const a = document.createElement("a");
                          a.href = URL.createObjectURL(blob);
                          a.download = "geckoscout-agent-report.md";
                          a.click();
                          URL.revokeObjectURL(a.href);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-400/50 hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5 text-violet-300" /> Export .md
                      </button>
                    </div>
                  </div>

                  {history.length > 1 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800/70 pt-3">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <History className="h-3 w-3 text-violet-300" /> Session Memory:
                      </span>
                      {history.map((item) => (
                        <button
                          key={item.prompt}
                          type="button"
                          onClick={() => {
                            setPrompt(item.prompt);
                            setResult(item);
                          }}
                          className={`max-w-[180px] truncate rounded-md border px-2 py-0.5 text-[11px] transition ${
                            result.prompt === item.prompt
                              ? "border-violet-400/60 bg-violet-500/15 text-violet-200"
                              : "border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                          }`}
                          title={item.prompt}
                        >
                          {item.prompt}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {result.findings.map((f) => (
                      <div
                        key={f.label}
                        className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                      >
                        <div className="text-[11px] font-semibold text-slate-400">{f.label}</div>
                        <div className="mt-1 text-xs font-semibold leading-relaxed text-white">
                          {f.value}
                        </div>
                        <div className="mt-2 inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                          Source: {f.source}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Autonomous Execution Plan & Live Tool Trace */}
                <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-white">
                      Autonomous Execution Plan & Tool Trace ({result.trace.length} calls)
                    </h3>
                  </div>

                  <div className="mb-4 grid gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300 sm:grid-cols-2">
                    {result.plan.map((p) => (
                      <div key={p} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{p}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    {result.trace.map((t) => (
                      <details
                        key={`${t.step}-${t.toolName}`}
                        className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5 text-xs"
                      >
                        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[11px] text-violet-300">
                              #{t.step} {t.toolName}
                            </span>
                            <span className="font-medium text-slate-200">{t.summary}</span>
                          </div>
                          <span className="text-[11px] text-slate-400">{t.durationMs}ms</span>
                        </summary>
                        <div className="mt-2.5 border-t border-slate-800 pt-2.5">
                          <div className="mb-1 text-[11px] text-slate-400">
                            Endpoint: <span className="font-mono text-cyan-300">{t.endpoint}</span>
                          </div>
                          <pre className="max-h-48 overflow-auto rounded-lg bg-black/50 p-2.5 font-mono text-[11px] text-emerald-300">
                            {JSON.stringify(t.evidence, null, 2)}
                          </pre>
                        </div>
                      </details>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right: Autonomous Background Monitor */}
          <div id="tour-scout-monitor" className="lg:col-span-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radar className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-semibold text-white">Autonomous Monitor (30s)</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMonitorActive((v) => !v)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    monitorActive
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {monitorActive ? "ON" : "PAUSED"}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Continuously scans trending Solana pools against your thresholds and flags matching momentum alerts.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-slate-400">Min 1h Buy %</label>
                  <input
                    type="number"
                    min={10}
                    max={95}
                    value={minBuyPct}
                    onChange={(e) => setMinBuyPct(Number(e.target.value) || 55)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Min Liquidity ($)</label>
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={minLiquidity}
                    onChange={(e) => setMinLiquidity(Number(e.target.value) || 25000)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={tickMonitor}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Scan Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!monitorData) return;
                    const blob = new Blob([JSON.stringify(monitorData, null, 2)], {
                      type: "application/json;charset=utf-8",
                    });
                    const a = document.createElement("a");
                    a.href = URL.createObjectURL(blob);
                    a.download = "geckoscout-signals.json";
                    a.click();
                    URL.revokeObjectURL(a.href);
                  }}
                  disabled={!monitorData}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 py-2 text-xs font-medium text-slate-200 hover:border-cyan-400/50 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 text-cyan-300" /> Export JSON
                </button>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Matched Live Alerts ({monitorData?.alerts.length ?? 0})</span>
                  <span>
                    {monitorData?.checkedAt
                      ? new Date(monitorData.checkedAt).toLocaleTimeString("en-US", {
                          hour12: false,
                        })
                      : "—"}
                  </span>
                </div>

                {monitorData?.alerts && monitorData.alerts.length > 0 ? (
                  monitorData.alerts.slice(0, 6).map((a) => (
                    <div
                      key={a.title}
                      className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs"
                    >
                      <div className="font-semibold text-white">{a.title}</div>
                      <div className="mt-0.5 text-[11px] text-cyan-200">{a.detail}</div>
                      <div className="mt-1 text-[10px] text-slate-400">Source: {a.source}</div>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
                    No pools currently match those thresholds. Lower Min 1h Buy % to widen alerts.
                  </p>
                )}
              </div>

              {/* Developer Webhook / API Integration Snippet */}
              <details className="mt-4 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <summary className="flex cursor-pointer items-center gap-1.5 font-medium text-slate-300 hover:text-white">
                  <Code2 className="h-3.5 w-3.5 text-violet-300" />
                  Developer API & Webhook Integration (curl)
                </summary>
                <pre className="mt-2 overflow-x-auto rounded-lg bg-black/60 p-2.5 font-mono text-[10px] text-cyan-300">
{`curl -X POST https://geckoscout.vercel.app/api/agent \\
  -H "Content-Type: application/json" \\
  -d '{"prompt":"${prompt.replace(/"/g, '\\"')}"}'`}
                </pre>
              </details>
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-12 border-t border-slate-800/80 bg-[#0b0d1b]/70 py-6">
        <div className="mx-auto flex max-w-[1680px] flex-col items-center justify-between gap-3 px-4 text-xs text-slate-400 sm:flex-row">
          <p>GeckoScout AI — Autonomous, data-grounded Solana market research agent. Not financial advice.</p>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-emerald-400 hover:underline"
            >
              Powered by CoinGecko API
            </a>
            <a
              href="https://www.geckoterminal.com"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-violet-400 hover:underline"
            >
              On-chain data provided by GeckoTerminal
            </a>
          </div>
        </div>
      </footer>

      <ScoutGuideModal
        open={tourOpen}
        step={tourStep}
        onClose={closeTour}
        onStepChange={setTourStep}
      />
    </div>
  );
}
