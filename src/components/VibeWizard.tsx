"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Flame,
  Gauge,
  Music,
  Play,
  Sparkles,
  Zap,
} from "lucide-react";
import { VIBE_OPTIONS } from "@/lib/seed-tracks";
import { useAumixStore } from "@/store/useAumixStore";
import {
  EnergyCurveId,
  HookIntensityId,
  VibeId,
} from "@/types/aumix";

const ENERGY_CURVES: Array<{
  id: EnergyCurveId;
  title: string;
  desc: string;
  tag: string;
  points: number[];
}> = [
  {
    id: "warmup-peak",
    title: "Warm-Up → Peak Hype",
    desc: "Starts smooth around 95–115 BPM and escalates into relentless peak-hour drops.",
    tag: "DYNAMIC RAMP",
    points: [28, 38, 52, 68, 84, 96],
  },
  {
    id: "nonstop-peak",
    title: "Non-Stop Peak",
    desc: "Maximum energy from track #1. High-BPM bangers locked tight for peak party hours.",
    tag: "FULL THROTTLE",
    points: [86, 92, 95, 91, 98, 96],
  },
  {
    id: "chill-groove",
    title: "Chill & Groove",
    desc: "Warm basslines, nu-disco & sing-alongs tailored for pre-games and rooftop lounges.",
    tag: "SMOOTH FLOW",
    points: [45, 58, 64, 60, 68, 62],
  },
];

const HOOK_INTENSITIES: Array<{
  id: HookIntensityId;
  title: string;
  durationLabel: string;
  desc: string;
}> = [
  {
    id: "fast-45",
    title: "Fast Mix",
    durationLabel: "45s Hooks",
    desc: "Straight to the drop. Rapid-fire transitions every 45 seconds.",
  },
  {
    id: "balanced-75",
    title: "Balanced",
    durationLabel: "75s Highlights",
    desc: "Room to sing the chorus + verse build before the next deck mixes in.",
  },
  {
    id: "full-track",
    title: "Full Tracks",
    durationLabel: "End-to-End",
    desc: "Plays complete songs with smooth 5-second outro-to-intro crossfades.",
  },
];

export function VibeWizard() {
  const router = useRouter();
  const { initPartySession, catalog } = useAumixStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedVibe, setSelectedVibe] = useState<VibeId>("bollywood-punjabi");
  const [selectedCurve, setSelectedCurve] =
    useState<EnergyCurveId>("warmup-peak");
  const [selectedHook, setSelectedHook] = useState<HookIntensityId>("fast-45");
  const [launching, setLaunching] = useState(false);

  const launchParty = async (
    vibe = selectedVibe,
    curve = selectedCurve,
    hook = selectedHook
  ) => {
    if (launching) return;
    setLaunching(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vibe,
          energyCurve: curve,
          hookIntensity: hook,
          crossfadeSec: 5,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const room = data.room;
        initPartySession({
          vibe,
          energyCurve: curve,
          hookIntensity: hook,
          roomCode: room.code,
          tracks: catalog,
          queue: room.queue,
          autoPlay: true,
        });
        router.push(`/party?room=${encodeURIComponent(room.code)}`);
        return;
      }
    } catch {
      // Offline fallback room creation
    }

    const fallbackCode = `AMX-${Math.floor(10 + Math.random() * 89)}`;
    initPartySession({
      vibe,
      energyCurve: curve,
      hookIntensity: hook,
      roomCode: fallbackCode,
      tracks: catalog,
      autoPlay: true,
    });
    router.push(`/party?room=${encodeURIComponent(fallbackCode)}`);
  };

  return (
    <div className="glass-card relative overflow-hidden rounded-3xl p-6 shadow-2xl sm:p-8">
      {/* Progress Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          {[1, 2, 3].map((num) => (
            <button
              key={num}
              onClick={() => setStep(num as 1 | 2 | 3)}
              className={`flex items-center gap-2 rounded-full px-3 py-1 font-mono text-xs font-semibold transition ${
                step === num
                  ? "bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] text-white shadow-lg"
                  : step > num
                  ? "bg-[#06B6D4]/20 text-[#06B6D4]"
                  : "bg-white/[0.05] text-zinc-500"
              }`}
            >
              <span>0{num}</span>
              <span className="hidden sm:inline">
                {num === 1 ? "Room Vibe" : num === 2 ? "Energy Curve" : "Hook Intensity"}
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={() => launchParty("bollywood-punjabi", "warmup-peak", "fast-45")}
          disabled={launching}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 py-1.5 text-xs font-semibold text-[#F59E0B] transition hover:bg-[#F59E0B]/25"
        >
          <Zap className="h-3.5 w-3.5" />
          Instant Party Mode
        </button>
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.22 }}
          >
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white sm:text-2xl">
                Step 1 — Pick the Room Vibe
              </h2>
              <p className="text-sm text-zinc-400">
                Select your crowd’s sound. AUMIX builds a 25-track BPM-matched
                setlist.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {VIBE_OPTIONS.map((vibe) => {
                const active = selectedVibe === vibe.id;
                return (
                  <button
                    key={vibe.id}
                    onClick={() => setSelectedVibe(vibe.id)}
                    className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? "border-[#8B5CF6] bg-[#8B5CF6]/15 shadow-[0_0_24px_rgba(139,92,246,0.28)]"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div
                      className="mb-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white"
                      style={{
                        background: `linear-gradient(90deg, ${vibe.accentFrom}, ${vibe.accentTo})`,
                      }}
                    >
                      <Music className="h-2.5 w-2.5" />
                      {vibe.badge}
                    </div>
                    <h3 className="text-base font-bold text-white">
                      {vibe.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {vibe.subtitle}
                    </p>
                    <div className="mt-3 font-mono text-[11px] text-[#06B6D4]">
                      {vibe.bpmRange}
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.22 }}
          >
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white sm:text-2xl">
                Step 2 — Set the Energy Curve
              </h2>
              <p className="text-sm text-zinc-400">
                Control how AUMIX sequences BPM and dancefloor intensity over
                the night.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {ENERGY_CURVES.map((curve) => {
                const active = selectedCurve === curve.id;
                return (
                  <button
                    key={curve.id}
                    onClick={() => setSelectedCurve(curve.id)}
                    className={`rounded-2xl border p-4 text-left transition-all ${
                      active
                        ? "border-[#06B6D4] bg-[#06B6D4]/15 shadow-[0_0_24px_rgba(6,182,212,0.22)]"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-white/20"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold tracking-wider text-[#06B6D4]">
                        {curve.tag}
                      </span>
                      <Activity className="h-4 w-4 text-[#8B5CF6]" />
                    </div>

                    {/* Mini Energy Curve Bar Graph */}
                    <div className="mb-3 flex h-12 items-end gap-1.5 rounded-xl bg-black/35 px-3 py-2">
                      {curve.points.map((pt, idx) => (
                        <div
                          key={idx}
                          style={{ height: `${pt}%` }}
                          className={`flex-1 rounded-t-sm transition-all ${
                            active
                              ? "bg-gradient-to-t from-[#8B5CF6] to-[#06B6D4]"
                              : "bg-zinc-600"
                          }`}
                        />
                      ))}
                    </div>

                    <h3 className="text-base font-bold text-white">
                      {curve.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {curve.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={{ duration: 0.22 }}
          >
            <div className="mb-4">
              <h2 className="text-xl font-bold text-white sm:text-2xl">
                Step 3 — Hook Intensity
              </h2>
              <p className="text-sm text-zinc-400">
                Skip long intros automatically and jump straight to the drop.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {HOOK_INTENSITIES.map((item) => {
                const active = selectedHook === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setSelectedHook(item.id)}
                    className={`rounded-2xl border p-5 text-left transition-all ${
                      active
                        ? "border-[#F59E0B] bg-[#F59E0B]/15 shadow-[0_0_24px_rgba(245,158,11,0.2)]"
                        : "border-white/[0.08] bg-white/[0.03] hover:border-white/20"
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="rounded-full bg-white/[0.07] px-2.5 py-0.5 font-mono text-xs font-bold text-[#F59E0B]">
                        {item.durationLabel}
                      </span>
                      {item.id === "fast-45" ? (
                        <Flame className="h-4 w-4 text-[#F59E0B]" />
                      ) : (
                        <Gauge className="h-4 w-4 text-[#06B6D4]" />
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {item.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Wizard Footer Controls */}
      <div className="mt-6 flex items-center justify-between border-t border-white/[0.08] pt-5">
        <button
          onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
          disabled={step === 1}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/[0.08] disabled:opacity-35"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="flex items-center gap-3">
          {step < 3 ? (
            <button
              onClick={() => setStep((s) => ((s + 1) as 1 | 2 | 3))}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-95"
            >
              Next Step
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={() => launchParty()}
              disabled={launching}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] via-[#06B6D4] to-[#F59E0B] px-6 py-3 text-sm font-bold text-white shadow-[0_0_32px_rgba(139,92,246,0.45)] transition hover:scale-[1.02] disabled:opacity-60"
            >
              {launching ? (
                <>
                  <Sparkles className="h-4 w-4 animate-spin" />
                  Generating 25-Track Set...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  Launch AUMIX
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
