import { NextRequest, NextResponse } from "next/server";
import { suggestTrackToRoom } from "@/lib/server-store";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  try {
    const body = await request.json();
    const room = suggestTrackToRoom(code, body ?? {});
    if (!room) {
      return NextResponse.json(
        { error: "Room or track not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ room });
  } catch {
    return NextResponse.json({ error: "Invalid suggestion" }, { status: 400 });
  }
}
