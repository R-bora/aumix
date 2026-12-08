import { NextRequest, NextResponse } from "next/server";
import { getAllTracks, searchTracks } from "@/lib/server-store";
import { VibeId } from "@/types/aumix";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const vibe = searchParams.get("vibe") as VibeId | null;

  let tracks = q ? searchTracks(q) : getAllTracks().filter((t) => !t.isBroken);
  if (vibe) {
    tracks = tracks.filter((t) => t.vibeTags.includes(vibe));
  }
  return NextResponse.json({ tracks });
}
