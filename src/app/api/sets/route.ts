import { NextRequest, NextResponse } from "next/server";
import { getSavedSets, savePartySet } from "@/lib/server-store";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const email = searchParams.get("email") ?? undefined;
  return NextResponse.json({ sets: getSavedSets(email) });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body?.name || !body?.vibe || !Array.isArray(body?.trackIds)) {
      return NextResponse.json({ error: "Invalid party set" }, { status: 400 });
    }
    const record = savePartySet({
      userEmail: body.userEmail ?? "guest@aumix.party",
      name: body.name,
      vibe: body.vibe,
      energyCurve: body.energyCurve ?? "warmup-peak",
      hookIntensity: body.hookIntensity ?? "fast-45",
      trackIds: body.trackIds,
    });
    return NextResponse.json({ set: record }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save set" }, { status: 400 });
  }
}
