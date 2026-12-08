import { NextRequest, NextResponse } from "next/server";
import { createRoom } from "@/lib/server-store";
import {
  CrossfadeDuration,
  EnergyCurveId,
  EraId,
  HookIntensityId,
  LanguageId,
  MoodId,
  VibeId,
} from "@/types/aumix";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const languages: LanguageId[] = Array.isArray(body?.languages)
      ? body.languages
      : ["hindi"];
    const moods: MoodId[] = Array.isArray(body?.moods)
      ? body.moods
      : ["dance"];
    const era: EraId =
      body?.era === "old" || body?.era === "trending" ? body.era : "mix";
    const artists: string[] = Array.isArray(body?.artists) ? body.artists : [];
    const vibe: VibeId = body?.vibe ?? moods[0] ?? "bollywood-punjabi";
    const energyCurve: EnergyCurveId = body?.energyCurve ?? "warmup-peak";
    const hookIntensity: HookIntensityId = body?.hookIntensity ?? "fast-45";
    const crossfadeSec: CrossfadeDuration =
      body?.crossfadeSec === 3 || body?.crossfadeSec === 8
        ? body.crossfadeSec
        : 5;

    const room = createRoom({
      vibe,
      languages,
      moods,
      era,
      artists,
      energyCurve,
      hookIntensity,
      crossfadeSec,
      preferredCode: body?.preferredCode,
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Failed to create party room" },
      { status: 500 }
    );
  }
}
