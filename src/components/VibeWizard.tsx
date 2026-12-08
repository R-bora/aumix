"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ListMusic, Search, Shuffle, X, Zap } from "lucide-react";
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
  QueueTrack,
} from "@/types/aumix";
import { filterMatchingTracks, generateCuratedSet } from "@/lib/set-generator";
import { TonightsSetModal } from "@/components/TonightsSetModal";

const ENERGY_OPTIONS: Array<{
  id: EnergyCurveId;
  title: string;
  subtitle: string;
}> = [
  {
    id: "warmup-peak",
    title: "Warming Up → Peak",
    subtitle: "Smooth build into peak drops",
  },
  {
    id: "nonstop-peak",
    title: "Only Bangers",
    subtitle: "Maximum energy from track #1",
  },
  {
    id: "chill-groove",
    title: "Chill & Groove",
    subtitle: "Relaxed flow you can talk over",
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
  step: 1 | 2 | 3 | 4;
  onStepChange: (s: 1 | 2 | 3 | 4) => void;
}

export function VibeWizard({ step, onStepChange }: VibeWizardProps) {
  const router = useRouter();
  const { initPartySession, catalog } = useAumixStore();

  const [selectedLangs, setSelectedLangs] = useState<LanguageId[]>(["hindi"]);
  const [selectedMoods, setSelectedMoods] = useState<MoodId[]>(["dance"]);
  const [selectedEra, setSelectedEra] = useState<EraId>("mix");
  const [selectedArtists, setSelectedArtists] = useState<string[]>([]);
  const [artistQuery, setArtistQuery] = useState("");
  const [selectedCurve, setSelectedCurve] =
    useState<EnergyCurveId>("warmup-peak");
  const [selectedHook, setSelectedHook] = useState<HookIntensityId>("fast-45");
  const [shuffleSeed, setShuffleSeed] = useState(0);

  const [launching, setLaunching] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [customPreviewQueue, setCustomPreviewQueue] = useState<QueueTrack[] | null>(
    null
  );

  // Artists available within the user's selected Language + Mood + Era
  const matchingPoolForArtists = useMemo(
    () =>
      filterMatchingTracks(catalog, {
        languages: selectedLangs,
        moods: selectedMoods,
        era: selectedEra,
        artists: [],
      }),
    [catalog, selectedLangs, selectedMoods, selectedEra]
  );

  const availableArtists = useMemo(() => {
    const all = extractPrimaryArtists(matchingPoolForArtists);
    const q = artistQuery.trim().toLowerCase();
    if (!q) return all.slice(0, 18);
    return all.filter((a) => a.name.toLowerCase().includes(q)).slice(0, 18);
  }, [matchingPoolForArtists, artistQuery]);

  const previewTracks = useMemo<QueueTrack[]>(() => {
    void shuffleSeed;
    if (customPreviewQueue) return customPreviewQueue;
    return generateCuratedSet(
      catalog,
      {
        languages: selectedLangs,
        moods: selectedMoods,
        era: selectedEra,
        artists: selectedArtists,
        energyCurve: selectedCurve,
        hookIntensity: selectedHook,
      },
      selectedCurve,
      selectedHook,
      25
    ).map((t, idx) => ({
      ...t,
      queueItemId: `qi-preview-${t.id}-${idx}-${shuffleSeed}`,
      upvotes: 0,
      downvotes: 0,
      score: 0,
    }));
  }, [
    catalog,
    selectedLangs,
    selectedMoods,
    selectedEra,
    selectedArtists,
    selectedCurve,
    selectedHook,
    customPreviewQueue,
    shuffleSeed,
  ]);

  const toggleLanguage = (lang: LanguageId) => {
    setCustomPreviewQueue(null);
    setSelectedArtists([]);
    if (lang === "all") {
      setSelectedLangs(["all"]);
      return;
    }
    const withoutAll = selectedLangs.filter((l) => l !== "all");
    if (withoutAll.includes(lang)) {
      const next = withoutAll.filter((l) => l !== lang);
      setSelectedLangs(next.length > 0 ? next : [lang]);
    } else {
      setSelectedLangs([...withoutAll, lang]);
    }
  };

  const toggleMood = (mood: MoodId) => {
    setCustomPreviewQueue(null);
    setSelectedArtists([]);
    if (selectedMoods.includes(mood)) {
      const next = selectedMoods.filter((m) => m !== mood);
      setSelectedMoods(next.length > 0 ? next : [mood]);
    } else {
      setSelectedMoods([...selectedMoods, mood]);
    }
  };

  const toggleArtist = (name: string) => {
    setCustomPreviewQueue(null);
    if (selectedArtists.includes(name)) {
      setSelectedArtists(selectedArtists.filter((a) => a !== name));
    } else {
      setSelectedArtists([...selectedArtists, name]);
    }
  };

  const launchParty = async (override?: {
    languages?: LanguageId[];
    moods?: MoodId[];
    era?: EraId;
    artists?: string[];
  }) => {
    if (launching) return;
    setLaunching(true);
    const langs = override?.languages ?? selectedLangs;
    const moods = override?.moods ?? selectedMoods;
    const era = override?.era ?? selectedEra;
    const artists = override?.artists ?? selectedArtists;

    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          languages: langs,
          moods,
          era,
          artists,
          energyCurve: selectedCurve,
          hookIntensity: selectedHook,
          crossfadeSec: 5,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        initPartySession({
          vibe: moods[0] ?? "dance",
          languages: langs,
          moods,
          era,
          artists,
          energyCurve: selectedCurve,
          hookIntensity: selectedHook,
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
      vibe: moods[0] ?? "dance",
      languages: langs,
      moods,
      era,
      artists,
      energyCurve: selectedCurve,
      hookIntensity: selectedHook,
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
          {/* STEP 1: STRICT LANGUAGE & MOOD */}
          {step === 1 && (
            <motion.div
              key="step-1"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-3xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl">
                    Language &amp; Mood
                  </h1>
                  <p className="mt-1 text-xs text-white/60">
                    Locked strictly to your picks — language &amp; mood never
                    drift mid-set.
                  </p>
                </div>
                <button
                  onClick={() =>
                    launchParty({
                      languages: ["hindi", "punjabi"],
                      moods: ["dance"],
                      era: "mix",
                      artists: [],
                    })
                  }
                  disabled={launching}
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#C8FF00] px-3.5 py-1 font-display text-xs uppercase tracking-wider text-[#C8FF00] transition hover:bg-[#C8FF00] hover:text-[#080808]"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Surprise Me →
                </button>
              </div>

              {/* Language Row */}
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white/50">
                  1A · Select Language (Strict)
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const active = selectedLangs.includes(lang.id);
                    return (
                      <button
                        key={lang.id}
                        onClick={() => toggleLanguage(lang.id)}
                        className={`rounded-2xl border-2 px-3.5 py-2.5 text-left transition active:scale-[0.98] ${
                          active
                            ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                            : "border-white/20 text-white hover:border-white/55"
                        }`}
                      >
                        <div className="font-display text-lg uppercase leading-none sm:text-xl">
                          {lang.title}
                        </div>
                        <div
                          className={`mt-0.5 truncate text-[11px] ${
                            active ? "text-[#080808]/75" : "text-white/55"
                          }`}
                        >
                          {lang.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Mood / Style Grid */}
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white/50">
                  1B · Select Vibe / Mood (e.g. Romantic = Only Romantic)
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {MOOD_OPTIONS.map((mood) => {
                    const active = selectedMoods.includes(mood.id);
                    return (
                      <button
                        key={mood.id}
                        onClick={() => toggleMood(mood.id)}
                        className={`flex flex-col justify-between rounded-2xl border-4 p-3 text-left transition active:scale-[0.98] sm:p-3.5 ${
                          active
                            ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                            : "border-white/20 text-white hover:border-white/55"
                        }`}
                      >
                        <span
                          className={`font-mono text-[9px] font-bold tracking-widest ${
                            active ? "text-[#080808]/75" : "text-[#C8FF00]"
                          }`}
                        >
                          {mood.badge}
                        </span>
                        <div className="mt-1.5">
                          <div className="font-display text-xl uppercase leading-none sm:text-2xl">
                            {mood.title}
                          </div>
                          <div
                            className={`mt-1 line-clamp-1 text-[11px] ${
                              active ? "text-[#080808]/80" : "text-white/60"
                            }`}
                          >
                            {mood.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 2: OLD OR TRENDING + ENERGY CURVE */}
          {step === 2 && (
            <motion.div
              key="step-2"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-3.5"
            >
              <div>
                <h1 className="font-display text-3xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl">
                  Old Or Trending?
                </h1>
                <p className="mt-1 text-xs text-white/60">
                  Choose classic throwbacks, latest trending drops, or a shuffled
                  mix + night energy.
                </p>
              </div>

              <div>
                <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white/50">
                  2A · Era Filter
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {ERA_OPTIONS.map((era) => {
                    const active = selectedEra === era.id;
                    return (
                      <button
                        key={era.id}
                        onClick={() => {
                          setSelectedEra(era.id);
                          setSelectedArtists([]);
                          setCustomPreviewQueue(null);
                        }}
                        className={`flex flex-col justify-between rounded-3xl border-4 p-4 text-left transition active:scale-[0.98] ${
                          active
                            ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                            : "border-white/20 text-white hover:border-white/55"
                        }`}
                      >
                        <span
                          className={`font-mono text-[10px] font-bold tracking-widest ${
                            active ? "text-[#080808]/75" : "text-[#C8FF00]"
                          }`}
                        >
                          {era.badge}
                        </span>
                        <div className="mt-2">
                          <div className="font-display text-2xl uppercase leading-none sm:text-3xl">
                            {era.title}
                          </div>
                          <p
                            className={`mt-1 text-xs ${
                              active ? "text-[#080808]/80" : "text-white/60"
                            }`}
                          >
                            {era.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-white/50">
                  2B · Energy Curve
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {ENERGY_OPTIONS.map((curve) => {
                    const active = selectedCurve === curve.id;
                    return (
                      <button
                        key={curve.id}
                        onClick={() => {
                          setSelectedCurve(curve.id);
                          setCustomPreviewQueue(null);
                        }}
                        className={`rounded-2xl border-2 px-4 py-3 text-left transition active:scale-[0.98] ${
                          active
                            ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                            : "border-white/20 text-white hover:border-white/55"
                        }`}
                      >
                        <div className="font-display text-xl uppercase leading-none">
                          {curve.title}
                        </div>
                        <div
                          className={`mt-1 text-xs ${
                            active ? "text-[#080808]/75" : "text-white/60"
                          }`}
                        >
                          {curve.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 3: ARTIST NAME PICKER ("WHO'S ON THE GUEST LIST?") */}
          {step === 3 && (
            <motion.div
              key="step-3"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-3xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl">
                    Who&apos;s On The Guest List?
                  </h1>
                  <p className="mt-1 text-xs text-white/60">
                    Pick specific artist(s) or skip to shuffle all{" "}
                    {matchingPoolForArtists.length} matching tracks.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setSelectedArtists([]);
                    onStepChange(4);
                  }}
                  className="rounded-full border-2 border-[#C8FF00] px-4 py-1.5 font-display text-xs uppercase tracking-wider text-[#C8FF00] transition hover:bg-[#C8FF00] hover:text-[#080808]"
                >
                  Skip · All Artists →
                </button>
              </div>

              {/* Search Artist Input */}
              <div className="relative">
                <Search className="absolute left-4 top-3 h-4 w-4 text-[#C8FF00]" />
                <input
                  type="text"
                  value={artistQuery}
                  onChange={(e) => setArtistQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && artistQuery.trim()) {
                      e.preventDefault();
                      toggleArtist(artistQuery.trim());
                      setArtistQuery("");
                    }
                  }}
                  placeholder="Find any artist (e.g. Arijit Singh, Diljit Dosanjh, Fisher, Drake)..."
                  className="w-full rounded-2xl border-2 border-white/25 bg-black py-2.5 pl-11 pr-4 text-sm text-white placeholder-white/40 outline-none focus:border-[#C8FF00]"
                />
              </div>

              {/* Selected Artist Chips */}
              {selectedArtists.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10px] uppercase text-[#C8FF00]">
                    Selected:
                  </span>
                  {selectedArtists.map((a) => (
                    <button
                      key={a}
                      onClick={() => toggleArtist(a)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#C8FF00] px-3 py-1 font-display text-xs uppercase text-[#080808]"
                    >
                      {a}
                      <X className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              {/* Dynamic Artist Pills */}
              <div className="flex flex-wrap gap-2">
                {availableArtists.map((a) => {
                  const active = selectedArtists.includes(a.name);
                  return (
                    <button
                      key={a.name}
                      onClick={() => toggleArtist(a.name)}
                      className={`rounded-full border-2 px-3.5 py-1.5 font-display text-sm uppercase tracking-wide transition active:scale-95 ${
                        active
                          ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                          : "border-white/20 text-white/85 hover:border-white/60"
                      }`}
                    >
                      {a.name}{" "}
                      <span
                        className={`font-mono text-[10px] ${
                          active ? "text-[#080808]/70" : "text-white/45"
                        }`}
                      >
                        ({a.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* STEP 4: HOOK INTENSITY + SHUFFLED SET REVIEW */}
          {step === 4 && (
            <motion.div
              key="step-4"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.18 }}
              className="flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="font-display text-3xl uppercase leading-[0.92] tracking-tight text-white sm:text-5xl">
                    Hook Intensity
                  </h1>
                  <p className="mt-1 text-xs text-white/60">
                    {previewTracks.length} shuffled tracks locked to{" "}
                    <span className="text-[#C8FF00]">
                      {selectedLangs.join("+").toUpperCase()} ·{" "}
                      {selectedMoods.join("+").toUpperCase()} ·{" "}
                      {selectedEra.toUpperCase()}
                      {selectedArtists.length > 0
                        ? ` · ${selectedArtists.join(", ").toUpperCase()}`
                        : ""}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setCustomPreviewQueue(null);
                      setShuffleSeed((s) => s + 1);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-white/30 px-3.5 py-1.5 font-display text-xs uppercase tracking-wider text-white transition hover:border-[#C8FF00] hover:text-[#C8FF00]"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle
                  </button>
                  <button
                    onClick={() => setPreviewOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#C8FF00] px-3.5 py-1.5 font-display text-xs uppercase tracking-wider text-[#C8FF00] transition hover:bg-[#C8FF00] hover:text-[#080808]"
                  >
                    <ListMusic className="h-3.5 w-3.5" />
                    Tonight&apos;s Set ({previewTracks.length})
                  </button>
                </div>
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
                      className={`flex flex-col justify-between rounded-3xl border-4 p-4 text-left transition active:scale-[0.98] md:p-5 ${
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
                      <div className="mt-3">
                        <h2 className="font-display text-3xl uppercase leading-none tracking-wide">
                          {item.title}
                        </h2>
                        <p
                          className={`mt-1.5 text-xs ${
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
      <div className="flex shrink-0 items-center gap-3 pt-2">
        {step > 1 && (
          <button
            onClick={() => onStepChange((step - 1) as 1 | 2 | 3 | 4)}
            className="h-[58px] rounded-[20px] border-2 border-white/30 px-6 font-display text-xl uppercase tracking-wider text-white transition hover:border-white md:h-[70px] md:px-8 md:text-2xl"
          >
            ← Back
          </button>
        )}

        {step < 4 ? (
          <button
            onClick={() => onStepChange((step + 1) as 1 | 2 | 3 | 4)}
            className="h-[58px] flex-1 rounded-[20px] bg-[#C8FF00] font-display text-2xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98] md:h-[70px] md:text-3xl"
          >
            Next →
          </button>
        ) : (
          <button
            onClick={() => launchParty()}
            disabled={launching}
            className="h-[58px] flex-1 rounded-[20px] bg-[#C8FF00] font-display text-2xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98] disabled:opacity-60 md:h-[70px] md:text-3xl"
          >
            {launching ? "SHUFFLING & LAUNCHING..." : "APPROVE & PLAY →"}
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
