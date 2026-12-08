import { NextRequest, NextResponse } from "next/server";
import { runAutonomousAgent } from "@/lib/agent-runner";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { prompt?: string };
    const result = await runAutonomousAgent(body.prompt || "");
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Agent execution failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
