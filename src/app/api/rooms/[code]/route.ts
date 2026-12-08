import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateRoom,
  registerGuestHeartbeat,
  syncHostRoomState,
} from "@/lib/server-store";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const { searchParams } = new URL(request.url);
  const guestId = searchParams.get("guestId");

  const room = guestId
    ? registerGuestHeartbeat(code, guestId)
    : getOrCreateRoom(code);

  if (!room) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }
  return NextResponse.json({ room });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  try {
    const body = await request.json();
    const room = syncHostRoomState(code, body);
    if (!room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }
    return NextResponse.json({ room });
  } catch {
    return NextResponse.json({ error: "Invalid sync payload" }, { status: 400 });
  }
}
