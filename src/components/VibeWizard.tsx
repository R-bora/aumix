"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ListMusic, Zap } from "lucide-react";
import { VIBE_OPTIONS } from "@/lib/seed-tracks";
import { useAumixStore } from "@/store/useAumixStore";
import {
  EnergyCurveId,
  HookIntensityId,
  QueueTrack,
  VibeId,
} from "@/types/aumix";
import { generateCuratedSet } from "@/lib/set-generator";
import { TonightsSetModal } from "@/components/TonightsSetModal";

const ENERGY_OPTIONS: Array<{
  id: EnergyCurveId;
  title: string;
  subtitle: string;
  bars: number[];
}> = [
  {
    id: "warmup-peak",
    title: "Warming Up → Peak",
    subtitle: "Smooth build from groove to relentless peak-hour drops.",
    bars: [30, 45, 62, 78, 92, 100],
  },
  {
    id: "nonstop-peak",
    title: "Only Bangers",
    subtitle: "Maximum BPM & energy from track #1. Zero chill.",
    bars: [90, 96, 94, 98, 95, 100],
  },
  {
    id: "chill-groove",
    title: "Chill & Groove",
    subtitle: "Music you can talk over. Warm basslines & sing-alongs.",
    bars: [45, 58, 65, 60, 68, 62],
  },
];

const HOOK_OPTIONS: Array<{
  id: HookIntensityId;
  title: string;
  badge: string;
  subtitle: string;
}> = [
  {
    id: "fast-45",
    title: "Fast Mix",
    badge: "45S HOOKS",
    subtitle: "Straight to the chorus/drop. Rapid 45-second transitions.",
  },
  {
    id: "balanced-75",
    title: "Balanced",
    badge: "75S HIGHLIGHTS",
    subtitle: "Room for a verse + full chorus before the next mix.",
  },
  {
    id: "full-track",
    title: "Full Tracks",
    badge: "END-TO-END",
    subtitle: "Complete tracks with smooth 5-second outro crossfades.",
  },
];

interface VibeWizardProps {
  step: 1 | 2 | 3;
  onStepChange: (s: 1 | 2 | 3) => void;
}

export function VibeWizard({ step, onStepChange }: VibeWizardProps) {
  const router = useRouter();
  const { initPartySession, catalog } = useAumixStore();

  const [selectedVibe, setSelectedVibe] = useState<VibeId>("bollywood-punjabi");
  const [selectedCurve, setSelectedCurve] =
    useState<EnergyCurveId>("warmup-peak");
  const [selectedHook, setSelectedHook] = useState<HookIntensityId>("fast-45");
  const [launching, setLaunching] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [customPreviewQueue, setCustomPreviewQueue] = useState<QueueTrack[] | null>(
    null
  );

  const previewTracks = useMemo<QueueTrack[]>(() => {
    if (customPreviewQueue) return customPreviewQueue;
    return generateCuratedSet(
      catalog,
      selectedVibe,
      selectedCurve,
      selectedHook,
      25
    ).map((t, idx) => ({
      ...t,
      queueItemId: `qi-preview-${t.id}-${idx}`,
      upvotes: 0,
      downvotes: 0,
      score: 0,
    }));
  }, [catalog, selectedVibe, selectedCurve, selectedHook, customPreviewQueue]);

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
        initPartySession({
          vibe,
          energyCurve: curve,
          hookIntensity: hook,
          roomCode: data.room.code,
          tracks: catalog,
          queue: customPreviewQueue ?? data.room.queue,
          autoPlay: true,
        });
        router.push(`/party?room=${encodeURIComponent(data.room.code)}`);
        return;
      }
    } catch {
      // Fallback room
    }

    const fallbackCode = `AMX-${Math.floor(10 + Math.random() * 89)}`;
    initPartySession({
      vibe,
      energyCurve: curve,
      hookIntensity: hook,
      roomCode: fallbackCode,
      tracks: catalog,
      queue: customPreviewQueue ?? undefined,
      autoPlay: true,
    });
    router.push(`/party?room=${encodeURIComponent(fallbackCode)}`);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between">
      {/* Center Step Panel */}
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col"
            >
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-4xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl md:text-6xl">
                    What Are We Playing?
                  </h1>
                  <p className="mt-1 text-xs text-white/60 sm:text-sm">
                    Every track starts at the hook. Dual-deck crossfading &amp;
                    live QR crowd queue.
                  </p>
                </div>
                <button
                  onClick={() =>
                    launchParty("bollywood-punjabi", "warmup-peak", "fast-45")
                  }
                  disabled={launching}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#C8FF00] px-4 py-1.5 font-display text-sm uppercase tracking-wider text-[#C8FF00] transition hover:bg-[#C8FF00] hover:text-[#080808]"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Surprise Me →
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {VIBE_OPTIONS.map((vibe) => {
                  const active = selectedVibe === vibe.id;
                  return (
                    <button
                      key={vibe.id}
                      onClick={() => {
                        setSelectedVibe(vibe.id);
                        setCustomPreviewQueue(null);
                      }}
                      className={`flex flex-col justify-between rounded-3xl border-4 p-4 text-left transition active:scale-[0.98] md:p-5 ${
                        active
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 bg-transparent text-white hover:border-white/55"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[10px] font-bold tracking-widest ${
                            active ? "text-[#080808]/75" : "text-[#C8FF00]"
                          }`}
                        >
                          {vibe.badge}
                        </span>
                        <span
                          className={`font-mono text-[11px] ${
                            active ? "text-[#080808]/75" : "text-white/50"
                          }`}
                        >
                          {vibe.bpmRange}
                        </span>
                      </div>

                      <div className="mt-3">
                        <h2 className="font-display text-2xl uppercase leading-none tracking-wide md:text-3xl">
                          {vibe.title}
                        </h2>
                        <p
                          className={`mt-1.5 line-clamp-2 text-xs ${
                            active ? "text-[#080808]/80" : "text-white/60"
                          }`}
                        >
                          {vibe.subtitle}
                        </p>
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
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col"
            >
              <div className="mb-4">
                <h1 className="font-display text-4xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl md:text-6xl">
                  Where In The Night Are We?
                </h1>
                <p className="mt-1 text-xs text-white/60 sm:text-sm">
                  Shapes BPM flow &amp; track intensity across your 25-song set.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {ENERGY_OPTIONS.map((curve) => {
                  const active = selectedCurve === curve.id;
                  return (
                    <button
                      key={curve.id}
                      onClick={() => {
                        setSelectedCurve(curve.id);
                        setCustomPreviewQueue(null);
                        onStepChange(3);
                      }}
                      className={`flex flex-col justify-between rounded-3xl border-4 p-5 text-left transition active:scale-[0.98] md:p-6 ${
                        active
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white hover:border-white/55"
                      }`}
                    >
                      <div className="mb-4 flex h-12 items-end gap-1.5">
                        {curve.bars.map((h, i) => (
                          <div
                            key={i}
                            style={{ height: `${h}%` }}
                            className={`flex-1 rounded-t ${
                              active ? "bg-[#080808]" : "bg-[#C8FF00]/80"
                            }`}
                          />
                        ))}
                      </div>
                      <div>
                        <h2 className="font-display text-3xl uppercase leading-none tracking-wide">
                          {curve.title}
                        </h2>
                        <p
                          className={`mt-2 text-xs sm:text-sm ${
                            active ? "text-[#080808]/80" : "text-white/65"
                          }`}
                        >
                          {curve.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col"
            >
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-4xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl md:text-6xl">
                    Hook Intensity
                  </h1>
                  <p className="mt-1 text-xs text-white/60 sm:text-sm">
                    Choose how long each song plays before Deck B crossfades in.
                  </p>
                </div>
                <button
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border-2 border-white/30 px-4 py-1.5 font-display text-sm uppercase tracking-wider text-white transition hover:border-[#C8FF00] hover:text-[#C8FF00]"
                >
                  <ListMusic className="h-4 w-4" />
                  Tonight&apos;s Set ({previewTracks.length})
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {HOOK_OPTIONS.map((item) => {
                  const active = selectedHook === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setSelectedHook(item.id);
                        setCustomPreviewQueue(null);
                      }}
                      className={`flex flex-col justify-between rounded-3xl border-4 p-5 text-left transition active:scale-[0.98] md:p-6 ${
                        active
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white hover:border-white/55"
                      }`}
                    >
                      <span
                        className={`font-mono text-xs font-bold tracking-widest ${
                          active ? "text-[#080808]/75" : "text-[#C8FF00]"
                        }`}
                      >
                        {item.badge}
                      </span>
                      <div className="mt-4">
                        <h2 className="font-display text-3xl uppercase leading-none tracking-wide">
                          {item.title}
                        </h2>
                        <p
                          className={`mt-2 text-xs sm:text-sm ${
                            active ? "text-[#080808]/80" : "text-white/65"
                          }`}
                        >
                          {item.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="flex shrink-0 items-center gap-3 pt-3">
        {step > 1 && (
          <button
            onClick={() => onStepChange((step - 1) as 1 | 2 | 3)}
            className="h-[60px] rounded-[20px] border-2 border-white/30 px-6 font-display text-xl uppercase tracking-wider text-white transition hover:border-white md:h-[74px] md:px-8 md:text-2xl"
          >
            ← Back
          </button>
        )}

        {step < 3 ? (
          <button
            onClick={() => onStepChange((step + 1) as 1 | 2 | 3)}
            className="h-[60px] flex-1 rounded-[20px] bg-[#C8FF00] font-display text-2xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98] md:h-[74px] md:text-3xl"
          >
            Next →
          </button>
        ) : (
          <button
            onClick={() => launchParty()}
            disabled={launching}
            className="h-[60px] flex-1 rounded-[20px] bg-[#C8FF00] font-display text-2xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98] disabled:opacity-60 md:h-[74px] md:text-3xl"
          >
            {launching ? "BUILDING SET..." : "APPROVE & PLAY →"}
          </button>
        )}
      </div>

      <TonightsSetModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        tracks={previewTracks}
        onReorder={(from, to) => {
          const copy = [...previewTracks];
          const [moved] = copy.splice(from, 1);
          if (moved) {
            copy.splice(to, 0, moved);
            setCustomPreviewQueue(copy);
          }
        }}
        onRemove={(id) =>
          setCustomPreviewQueue(
            previewTracks.filter((t) => t.queueItemId !== id)
          )
        }
        onApprove={() => {
          setPreviewOpen(false);
          launchParty();
        }}
      />
    </div>
  );
}
