import { NextRequest, NextResponse } from "next/server";
import { getAllTracks, searchTracks } from "@/lib/server-store";
import { EraId, LanguageId, MoodId, VibeId } from "@/types/aumix";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q");
  const vibe = searchParams.get("vibe") as VibeId | null;
  const lang = searchParams.get("lang") as LanguageId | null;
  const mood = searchParams.get("mood") as MoodId | null;
  const era = searchParams.get("era") as EraId | null;

  let tracks = q ? searchTracks(q) : getAllTracks().filter((t) => !t.isBroken);
  if (lang && lang !== "all") {
    tracks = tracks.filter((t) => t.language === lang);
  }
  if (mood) {
    tracks = tracks.filter((t) => t.moods.includes(mood));
  }
  if (era && era !== "mix") {
    tracks = tracks.filter((t) => t.era === era);
  }
  if (vibe) {
    tracks = tracks.filter(
      (t) => t.vibeTags.includes(vibe) || t.moods.includes(vibe as MoodId)
    );
  }
  return NextResponse.json({ tracks });
}
