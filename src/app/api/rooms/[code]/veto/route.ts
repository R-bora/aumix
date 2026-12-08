import { NextRequest, NextResponse } from "next/server";
import { triggerGuestVeto } from "@/lib/server-store";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  try {
    const body = await request.json().catch(() => ({}));
    const guestId = String(body?.guestId || `anon-${Date.now()}`);
    const result = triggerGuestVeto(code, guestId);
    if (!result) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ error: "Failed to process veto" }, { status: 400 });
  }
}
