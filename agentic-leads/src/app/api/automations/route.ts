import { NextRequest, NextResponse } from "next/server";
import { executeAutomation } from "@/lib/automation";
import { getState } from "@/lib/state";

export async function GET() {
  const { automations } = getState();
  return NextResponse.json({ automations });
}

export async function POST(request: NextRequest) {
  try {
    const { taskId } = (await request.json()) as { taskId: string };
    const state = getState();
    const task = state.automations.find((item) => item.id === taskId);

    if (!task) {
      return NextResponse.json({ error: "Task not found" }, { status: 404 });
    }

    await executeAutomation(task);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Automation execution failed", error);
    return NextResponse.json({ error: "Failed to execute automation" }, { status: 500 });
  }
}
