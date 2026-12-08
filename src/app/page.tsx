"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Zap } from "lucide-react";
import { VibeWizard } from "@/components/VibeWizard";
import { AuthModal } from "@/components/AuthModal";
import { useAumixStore } from "@/store/useAumixStore";
import { SavedPartySetRecord } from "@/types/aumix";

export default function LandingPage() {
  const router = useRouter();
  const { userSession, initPartySession, catalog } = useAumixStore();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [joinCode, setJoinCode] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [startingFast, setStartingFast] = useState(false);

  const handleStartPartyMode = async () => {
    if (startingFast) return;
    setStartingFast(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          languages: ["hindi", "punjabi"],
          moods: ["dance"],
          era: "mix",
          artists: [],
          energyCurve: "warmup-peak",
          hookIntensity: "fast-45",
          crossfadeSec: 5,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        initPartySession({
          vibe: "dance",
          languages: ["hindi", "punjabi"],
          moods: ["dance"],
          era: "mix",
          artists: [],
          energyCurve: "warmup-peak",
          hookIntensity: "fast-45",
          roomCode: data.room.code,
          tracks: catalog,
          queue: data.room.queue,
          autoPlay: true,
        });
        router.push(`/party?room=${encodeURIComponent(data.room.code)}`);
        return;
      }
    } catch {
      // Fallback
    }
    const code = `AMX-${Math.floor(10 + Math.random() * 89)}`;
    initPartySession({
      vibe: "dance",
      languages: ["hindi", "punjabi"],
      moods: ["dance"],
      era: "mix",
      artists: [],
      energyCurve: "warmup-peak",
      hookIntensity: "fast-45",
      roomCode: code,
      tracks: catalog,
      autoPlay: true,
    });
    router.push(`/party?room=${encodeURIComponent(code)}`);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    const formatted = cleaned.startsWith("AMX-") ? cleaned : `AMX-${cleaned}`;
    router.push(`/room/${encodeURIComponent(formatted)}`);
  };

  const handleLoadSavedSet = async (saved: SavedPartySetRecord) => {
    const matched = saved.trackIds
      .map((id) => catalog.find((t) => t.id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
    const code = `AMX-${Math.floor(10 + Math.random() * 89)}`;
    await fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vibe: saved.vibe,
        energyCurve: saved.energyCurve,
        hookIntensity: saved.hookIntensity,
        preferredCode: code,
      }),
    }).catch(() => {});

    initPartySession({
      vibe: saved.vibe,
      energyCurve: saved.energyCurve,
      hookIntensity: saved.hookIntensity,
      roomCode: code,
      tracks: matched.length >= 3 ? matched : catalog,
      autoPlay: true,
    });
    router.push(`/party?room=${encodeURIComponent(code)}`);
  };

  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-[#080808] px-[4vw] py-[2.5vh]">
      {/* Ambient Radial Lime Glow */}
      <div className="pointer-events-none fixed -left-[18vw] top-[12vh] h-[85vh] w-[85vw] animate-pulse-glow rounded-full bg-[radial-gradient(closest-side,rgba(200,255,0,0.12),transparent)]" />

      {/* Top Header Bar */}
      <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 pb-2">
        <div className="flex items-center gap-3">
          <span className="font-display text-3xl uppercase tracking-tight text-[#C8FF00] md:text-4xl">
            AUMIX
          </span>
          <span className="rounded-full border border-white/20 px-2.5 py-0.5 font-mono text-xs text-white/60">
            {step} / 4
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleJoinRoom} className="hidden items-center gap-1.5 sm:flex">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="AMX-79"
              className="w-24 rounded-full border-2 border-white/20 bg-transparent px-3 py-1.5 font-mono text-xs text-white placeholder-white/40 outline-none focus:border-[#C8FF00]"
            />
            <button
              type="submit"
              className="rounded-full border-2 border-white/25 px-3 py-1.5 font-display text-xs uppercase tracking-wider text-white hover:border-white"
            >
              Join
            </button>
          </form>

          <button
            onClick={() => setAuthOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/25 px-3.5 py-1.5 font-display text-xs uppercase tracking-wider text-white/85 transition hover:border-white"
          >
            <User className="h-3.5 w-3.5 text-[#C8FF00]" />
            {userSession ? userSession.name : "Sign In"}
          </button>

          <button
            onClick={handleStartPartyMode}
            disabled={startingFast}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#C8FF00] px-4 py-1.5 font-display text-sm uppercase tracking-wider text-[#080808] transition hover:opacity-90"
          >
            <Zap className="h-3.5 w-3.5 fill-current" />
            {startingFast ? "Booting..." : "Start Party"}
          </button>
        </div>
      </header>

      {/* Screen-Fit 3-Step Setup Wizard */}
      <VibeWizard step={step} onStepChange={setStep} />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onLoadSavedSet={handleLoadSavedSet}
      />
    </main>
  );
}
