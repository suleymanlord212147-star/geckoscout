"use client";

import React from "react";
import { ArrowRight, Bot, CheckCircle2, Cpu, Database, ShieldCheck } from "lucide-react";

interface TraceItem {
  toolName: string;
  durationMs: number;
}

export default function AgentPipelineGraph({
  running,
  trace,
}: {
  running: boolean;
  trace: TraceItem[];
}) {
  const hasSolana = trace.some((t) => t.toolName.startsWith("solana_rpc"));
  const hasGeckoTerm = trace.some((t) => t.toolName.startsWith("geckoterminal"));
  const hasCoinGecko = trace.some((t) => t.toolName.startsWith("coingecko"));
  const completed = !running && trace.length > 0;

  const nodes = [
    {
      title: "Planner Core",
      role: "Mission Decomposition",
      icon: Cpu,
      active: running || completed,
      ms: null as number | null,
    },
    {
      title: "On-Chain Auditor",
      role: "Solana RPC Verify",
      icon: ShieldCheck,
      active: running || hasSolana,
      ms: trace.find((t) => t.toolName.startsWith("solana_rpc"))?.durationMs ?? null,
    },
    {
      title: "Flow Analyst",
      role: "GeckoTerminal Pools",
      icon: Database,
      active: running || hasGeckoTerm,
      ms: trace.find((t) => t.toolName.startsWith("geckoterminal"))?.durationMs ?? null,
    },
    {
      title: "Market Oracle",
      role: "CoinGecko Analyst",
      icon: Database,
      active: running || hasCoinGecko,
      ms: trace.find((t) => t.toolName.startsWith("coingecko"))?.durationMs ?? null,
    },
    {
      title: "Chief Strategist",
      role: "Source-Cited Synthesis",
      icon: Bot,
      active: completed,
      ms: null as number | null,
    },
  ];

  return (
    <div className="glass-panel rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wider text-violet-300">
          Multi-Agent Council Execution Pipeline
        </span>
        <span className="text-[11px] text-slate-400">
          {running
            ? "Executing parallel & sequential verification..."
            : completed
            ? "All specialist agents verified & cross-grounded"
            : "Ready"}
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-5">
        {nodes.map((node, idx) => {
          const Icon = node.icon;
          return (
            <div key={node.title} className="relative flex items-center gap-1.5">
              <div
                className={`flex-1 rounded-xl border p-2.5 transition-all ${
                  node.active
                    ? "border-violet-500/40 bg-violet-500/10"
                    : "border-slate-800 bg-slate-950/60 opacity-65"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      running && !completed
                        ? "animate-pulse text-cyan-300"
                        : node.active
                        ? "text-violet-300"
                        : "text-slate-500"
                    }`}
                  />
                  {completed && node.active && (
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                  )}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-white">{node.title}</div>
                <div className="text-[10px] text-slate-400">{node.role}</div>
                {node.ms !== null && (
                  <div className="mt-1 font-mono text-[10px] text-cyan-300">{node.ms}ms</div>
                )}
              </div>
              {idx < nodes.length - 1 && (
                <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-600 sm:block" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
