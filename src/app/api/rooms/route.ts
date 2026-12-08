import { NextRequest, NextResponse } from "next/server";
import { createRoom } from "@/lib/server-store";
import {
  CrossfadeDuration,
  EnergyCurveId,
  HookIntensityId,
  VibeId,
} from "@/types/aumix";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const vibe: VibeId = body?.vibe ?? "bollywood-punjabi";
    const energyCurve: EnergyCurveId = body?.energyCurve ?? "warmup-peak";
    const hookIntensity: HookIntensityId = body?.hookIntensity ?? "fast-45";
    const crossfadeSec: CrossfadeDuration =
      body?.crossfadeSec === 3 || body?.crossfadeSec === 8
        ? body.crossfadeSec
        : 5;

    const room = createRoom({
      vibe,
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
