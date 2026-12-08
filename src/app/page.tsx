"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Disc3,
  Flame,
  Layers,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  User,
  Zap,
} from "lucide-react";
import { WaveformBackground } from "@/components/WaveformBackground";
import { VibeWizard } from "@/components/VibeWizard";
import { AuthModal } from "@/components/AuthModal";
import { useAumixStore } from "@/store/useAumixStore";
import { SavedPartySetRecord } from "@/types/aumix";

export default function LandingPage() {
  const router = useRouter();
  const { userSession, initPartySession, catalog } = useAumixStore();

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
          vibe: "bollywood-punjabi",
          energyCurve: "warmup-peak",
          hookIntensity: "fast-45",
          crossfadeSec: 5,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        initPartySession({
          vibe: "bollywood-punjabi",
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
      vibe: "bollywood-punjabi",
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
    <div className="relative min-h-screen">
      <WaveformBackground />

      {/* Top Navigation */}
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#8B5CF6] to-[#06B6D4] shadow-[0_0_24px_rgba(139,92,246,0.45)]">
            <Disc3 className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-white">
              AUMIX
            </span>
            <span className="ml-2 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-[#06B6D4]">
              aumix.party
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form onSubmit={handleJoinRoom} className="flex items-center gap-1.5">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              placeholder="Room e.g. AMX-79"
              className="w-36 rounded-xl border border-white/10 bg-[#121216]/90 px-3 py-2 font-mono text-xs text-white placeholder-zinc-500 outline-none focus:border-[#06B6D4]"
            />
            <button
              type="submit"
              className="rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.12]"
            >
              Join
            </button>
          </form>

          <button
            onClick={() => setAuthOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#121216]/90 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25"
          >
            <User className="h-3.5 w-3.5 text-[#8B5CF6]" />
            {userSession ? userSession.name : "Sign In (Optional)"}
          </button>

          <button
            onClick={handleStartPartyMode}
            disabled={startingFast}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] px-4 py-2 text-xs font-bold text-white shadow-[0_0_24px_rgba(139,92,246,0.4)] transition hover:opacity-95"
          >
            <Zap className="h-3.5 w-3.5" />
            {startingFast ? "Starting..." : "Start Party Mode"}
          </button>
        </div>
      </header>

      {/* Main Hero + Embedded 3-Step Vibe Launcher */}
      <main className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-8 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-end"
        >
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/10 px-3 py-1 text-xs font-semibold text-[#C4B5FD]">
              <Radio className="h-3.5 w-3.5 text-[#06B6D4]" />
              AUTONOMOUS DUAL-DECK PARTY DJ
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Zero dead air.{" "}
              <span className="bg-gradient-to-r from-[#8B5CF6] via-[#06B6D4] to-[#F59E0B] bg-clip-text text-transparent">
                Straight to the drop.
              </span>
            </h1>
            <p className="text-sm leading-relaxed text-zinc-400 sm:text-base">
              AUMIX replaces clunky YouTube queues with overlapping Deck A/B
              crossfades, automated hook-to-hook jumping, live QR crowd voting,
              and anti-sleep mobile resilience.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleStartPartyMode}
              disabled={startingFast}
              className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-zinc-950 shadow-xl transition hover:bg-zinc-200"
            >
              <Sparkles className="h-4 w-4 text-[#8B5CF6]" />
              Start Party Mode Now
            </button>
          </div>
        </motion.div>

        {/* Embedded 3-Step Vibe & Set Generator */}
        <VibeWizard />

        {/* Architecture Highlights */}
        <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card rounded-2xl p-4">
            <Layers className="mb-2.5 h-5 w-5 text-[#8B5CF6]" />
            <h3 className="text-sm font-bold text-white">
              Dual-Deck Crossfading
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Deck A &amp; B pre-buffer and interpolate smoothly over 3s, 5s, or
              8s — or mix local audio via Web Audio GainNodes.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <Flame className="mb-2.5 h-5 w-5 text-[#F59E0B]" />
            <h3 className="text-sm font-bold text-white">
              Straight-to-the-Hook
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Seeks directly to each track’s peak drop zone and learns better
              cut-points from live scrubs &amp; skips.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <QrCode className="mb-2.5 h-5 w-5 text-[#06B6D4]" />
            <h3 className="text-sm font-bold text-white">
              QR Crowd Control
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Guests scan to upvote the queue, suggest songs, or trigger a
              &gt;50% 15-second emergency veto skip.
            </p>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <ShieldCheck className="mb-2.5 h-5 w-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              Anti-Sleep &amp; OLED Dim
            </h3>
            <p className="mt-1 text-xs text-zinc-400">
              Automatic Screen Wake Lock plus a pure black #000000 pocket mode
              so your speaker phone never locks mid-set.
            </p>
          </div>
        </section>
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onLoadSavedSet={handleLoadSavedSet}
      />
    </div>
  );
}
