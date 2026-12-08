import { NextRequest, NextResponse } from "next/server";
import { recordTrackFeedback } from "@/lib/server-store";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const body = await request.json();
    const action = body?.action;
    const timestampSec = Number(body?.timestampSec ?? 0);
    const deltaSec = Number(body?.deltaSec ?? 0);

    if (
      !["SCRUB_BACK", "SCRUB_FORWARD", "EARLY_SKIP", "HOOK_CONFIRMED"].includes(
        action
      )
    ) {
      return NextResponse.json({ error: "Invalid feedback action" }, { status: 400 });
    }

    const updated = recordTrackFeedback(id, action, timestampSec, deltaSec);
    if (!updated) {
      return NextResponse.json({ error: "Track not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, track: updated });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
