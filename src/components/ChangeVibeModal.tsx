"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { VIBE_OPTIONS } from "@/lib/seed-tracks";
import { useAumixStore } from "@/store/useAumixStore";
import {
  EnergyCurveId,
  HookIntensityId,
  VibeId,
} from "@/types/aumix";
import { generateCuratedSet } from "@/lib/set-generator";

interface ChangeVibeModalProps {
  open: boolean;
  onClose: () => void;
  onApplied: () => void;
}

const ENERGY_PILLS: Array<{ id: EnergyCurveId; label: string }> = [
  { id: "warmup-peak", label: "Warming Up → Peak" },
  { id: "nonstop-peak", label: "Only Bangers" },
  { id: "chill-groove", label: "Chill & Groove" },
];

const HOOK_PILLS: Array<{ id: HookIntensityId; label: string }> = [
  { id: "fast-45", label: "Fast 45s Hooks" },
  { id: "balanced-75", label: "Balanced 75s" },
  { id: "full-track", label: "Full Tracks" },
];

export function ChangeVibeModal({
  open,
  onClose,
  onApplied,
}: ChangeVibeModalProps) {
  const {
    vibe,
    energyCurve,
    hookIntensity,
    catalog,
    roomCode,
    setQueue,
    setStatusBanner,
  } = useAumixStore();

  const [nextVibe, setNextVibe] = useState<VibeId>(vibe);
  const [nextEnergy, setNextEnergy] = useState<EnergyCurveId>(energyCurve);
  const [nextHook, setNextHook] = useState<HookIntensityId>(hookIntensity);

  const applyChanges = () => {
    const curated = generateCuratedSet(
      catalog,
      nextVibe,
      nextEnergy,
      nextHook,
      25
    );
    const queued = curated.map((t, idx) => ({
      ...t,
      queueItemId: `qi-restyle-${t.id}-${Date.now()}-${idx}`,
      upvotes: 0,
      downvotes: 0,
      score: 0,
    }));
    useAumixStore.setState({
      vibe: nextVibe,
      energyCurve: nextEnergy,
      hookIntensity: nextHook,
    });
    setQueue(queued);
    setStatusBanner(`Vibe updated: ${nextVibe.toUpperCase()} · ${nextEnergy.toUpperCase()}`);
    fetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vibe: nextVibe,
        energyCurve: nextEnergy,
        hookIntensity: nextHook,
        queue: queued,
      }),
    }).catch(() => {});
    onApplied();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-xl flex-col rounded-3xl border-2 border-white/20 bg-[#0d0d0f] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-3xl uppercase tracking-wide text-white">
                Change The Vibe
              </h2>
              <button
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/25 text-white/75 hover:border-white hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="modal-scroll flex-1 space-y-5 overflow-y-auto pr-1">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">
                  Where in the night
                </p>
                <div className="flex flex-wrap gap-2">
                  {ENERGY_PILLS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setNextEnergy(p.id)}
                      className={`rounded-full border-2 px-4 py-1.5 font-display text-sm uppercase tracking-wide transition ${
                        nextEnergy === p.id
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">
                  Vibe / Genre
                </p>
                <div className="flex flex-wrap gap-2">
                  {VIBE_OPTIONS.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setNextVibe(v.id)}
                      className={`rounded-full border-2 px-4 py-1.5 font-display text-sm uppercase tracking-wide transition ${
                        nextVibe === v.id
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {v.title}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/50">
                  Hook Intensity
                </p>
                <div className="flex flex-wrap gap-2">
                  {HOOK_PILLS.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => setNextHook(h.id)}
                      className={`rounded-full border-2 px-4 py-1.5 font-display text-sm uppercase tracking-wide transition ${
                        nextHook === h.id
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={applyChanges}
              className="mt-5 w-full rounded-2xl bg-[#C8FF00] py-3.5 font-display text-xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98]"
            >
              Apply New Vibe →
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
