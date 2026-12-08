import { NextRequest, NextResponse } from "next/server";
import { voteRoomQueueItem } from "@/lib/server-store";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  try {
    const body = await request.json();
    const { queueItemId, direction } = body ?? {};
    if (!queueItemId || (direction !== "up" && direction !== "down")) {
      return NextResponse.json({ error: "Invalid vote request" }, { status: 400 });
    }
    const room = voteRoomQueueItem(code, queueItemId, direction);
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    return NextResponse.json({ room });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
