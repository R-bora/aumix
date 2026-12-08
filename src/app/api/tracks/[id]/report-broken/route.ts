import { NextRequest, NextResponse } from "next/server";
import { reportBrokenTrack } from "@/lib/server-store";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const updated = reportBrokenTrack(id);
  if (!updated) {
    return NextResponse.json({ error: "Track not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, track: updated });
}
