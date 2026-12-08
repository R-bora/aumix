"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Shuffle, X } from "lucide-react";
import {
  ERA_OPTIONS,
  LANGUAGE_OPTIONS,
  MOOD_OPTIONS,
  extractPrimaryArtists,
} from "@/lib/seed-tracks";
import { useAumixStore } from "@/store/useAumixStore";
import {
  EnergyCurveId,
  EraId,
  HookIntensityId,
  LanguageId,
  MoodId,
} from "@/types/aumix";
import { filterMatchingTracks, generateCuratedSet } from "@/lib/set-generator";
import { dualDeckEngine } from "@/lib/dual-deck-engine";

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
    languages,
    moods,
    era,
    artists,
    energyCurve,
    hookIntensity,
    catalog,
    roomCode,
    activeDeck,
    setQueue,
    setStatusBanner,
  } = useAumixStore();

  const [nextLangs, setNextLangs] = useState<LanguageId[]>(languages);
  const [nextMoods, setNextMoods] = useState<MoodId[]>(moods);
  const [nextEra, setNextEra] = useState<EraId>(era);
  const [nextArtists, setNextArtists] = useState<string[]>(artists);
  const [nextEnergy, setNextEnergy] = useState<EnergyCurveId>(energyCurve);
  const [nextHook, setNextHook] = useState<HookIntensityId>(hookIntensity);

  const matchingPool = useMemo(
    () =>
      filterMatchingTracks(catalog, {
        languages: nextLangs,
        moods: nextMoods,
        era: nextEra,
        artists: [],
      }),
    [catalog, nextLangs, nextMoods, nextEra]
  );

  const topArtists = useMemo(
    () => extractPrimaryArtists(matchingPool).slice(0, 12),
    [matchingPool]
  );

  const toggleLang = (id: LanguageId) => {
    setNextArtists([]);
    if (id === "all") {
      setNextLangs(["all"]);
      return;
    }
    const clean = nextLangs.filter((l) => l !== "all");
    if (clean.includes(id)) {
      const res = clean.filter((l) => l !== id);
      setNextLangs(res.length > 0 ? res : [id]);
    } else {
      setNextLangs([...clean, id]);
    }
  };

  const toggleMood = (id: MoodId) => {
    setNextArtists([]);
    if (nextMoods.includes(id)) {
      const res = nextMoods.filter((m) => m !== id);
      setNextMoods(res.length > 0 ? res : [id]);
    } else {
      setNextMoods([...nextMoods, id]);
    }
  };

  const toggleArtist = (name: string) => {
    setNextArtists((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  const applyChanges = () => {
    const curated = generateCuratedSet(
      catalog,
      {
        languages: nextLangs,
        moods: nextMoods,
        era: nextEra,
        artists: nextArtists,
        energyCurve: nextEnergy,
        hookIntensity: nextHook,
      },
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
      vibe: nextMoods[0] ?? "dance",
      languages: nextLangs,
      moods: nextMoods,
      era: nextEra,
      artists: nextArtists,
      energyCurve: nextEnergy,
      hookIntensity: nextHook,
    });

    setQueue(queued);

    // Pre-cue Deck B immediately with the #1 matching track and optionally mix
    const standbyId = activeDeck === "A" ? "B" : "A";
    if (queued[0]) {
      dualDeckEngine.loadTrackOnDeck(
        standbyId,
        queued[0],
        queued[0].hookStartSec,
        false
      );
    }

    setStatusBanner(
      `LOCKED TO ${nextLangs.join("+").toUpperCase()} · ${nextMoods
        .join("+")
        .toUpperCase()} · ${nextEra.toUpperCase()}`
    );

    fetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vibe: nextMoods[0] ?? "dance",
        languages: nextLangs,
        moods: nextMoods,
        era: nextEra,
        artists: nextArtists,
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
            className="flex max-h-[86dvh] w-full max-w-2xl flex-col rounded-3xl border-2 border-white/20 bg-[#0d0d0f] p-6 shadow-2xl"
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

            <div className="modal-scroll flex-1 space-y-4 overflow-y-auto pr-1">
              {/* Languages */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Languages (Strict)
                </p>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => toggleLang(l.id)}
                      className={`rounded-full border-2 px-3.5 py-1 font-display text-sm uppercase transition ${
                        nextLangs.includes(l.id)
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {l.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Moods */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Mood / Style (Strict)
                </p>
                <div className="flex flex-wrap gap-2">
                  {MOOD_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => toggleMood(m.id)}
                      className={`rounded-full border-2 px-3.5 py-1 font-display text-sm uppercase transition ${
                        nextMoods.includes(m.id)
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {m.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Era: Old vs Trending */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Old Or Trending
                </p>
                <div className="flex flex-wrap gap-2">
                  {ERA_OPTIONS.map((e) => (
                    <button
                      key={e.id}
                      onClick={() => {
                        setNextEra(e.id);
                        setNextArtists([]);
                      }}
                      className={`rounded-full border-2 px-3.5 py-1 font-display text-sm uppercase transition ${
                        nextEra === e.id
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/80 hover:border-white/50"
                      }`}
                    >
                      {e.title}
                    </button>
                  ))}
                </div>
              </div>

              {/* Artists */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  Artists (Optional · {matchingPool.length} songs match above)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {topArtists.map((a) => (
                    <button
                      key={a.name}
                      onClick={() => toggleArtist(a.name)}
                      className={`rounded-full border px-3 py-1 font-display text-xs uppercase transition ${
                        nextArtists.includes(a.name)
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/75 hover:border-white/50"
                      }`}
                    >
                      {a.name} ({a.count})
                    </button>
                  ))}
                </div>
              </div>

              {/* Energy & Hook */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    Energy
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ENERGY_PILLS.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => setNextEnergy(p.id)}
                        className={`rounded-full border px-3 py-1 font-display text-xs uppercase ${
                          nextEnergy === p.id
                            ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                            : "border-white/20 text-white/80"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                    Hook Length
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {HOOK_PILLS.map((h) => (
                      <button
                        key={h.id}
                        onClick={() => setNextHook(h.id)}
                        className={`rounded-full border px-3 py-1 font-display text-xs uppercase ${
                          nextHook === h.id
                            ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                            : "border-white/20 text-white/80"
                        }`}
                      >
                        {h.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={applyChanges}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] py-3.5 font-display text-xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98]"
            >
              <Shuffle className="h-4 w-4" />
              Shuffle &amp; Apply Vibe →
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
