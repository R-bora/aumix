import {
  EnergyCurveId,
  EraId,
  HookIntensityId,
  LanguageId,
  MoodId,
  PartyPreferences,
  Track,
  VibeId,
} from "@/types/aumix";

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Filters tracks strictly by Language, Mood, Era, and optional Artist(s)
 * so the language/mood never drifts mid-party, and shuffles them every launch.
 */
export function filterMatchingTracks(
  catalog: Track[],
  prefs: Partial<PartyPreferences> & { vibe?: VibeId }
): Track[] {
  const usable = catalog.filter((t) => !t.isBroken);
  const languages = prefs.languages ?? [];
  const moods = prefs.moods ?? [];
  const era: EraId = prefs.era ?? "mix";
  const artists = (prefs.artists ?? [])
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);

  // 1. Strict Language match (unless "all" or empty)
  const useAllLang = languages.length === 0 || languages.includes("all");
  const langMatched = useAllLang
    ? usable
    : usable.filter((t) =>
        languages.includes(t.language as LanguageId)
      );

  // 2. Strict Mood match (supports MoodId or legacy VibeId mapping)
  const moodMatched =
    moods.length > 0
      ? langMatched.filter((t) => t.moods.some((m) => moods.includes(m)))
      : prefs.vibe
      ? langMatched.filter(
          (t) =>
            t.vibeTags.includes(prefs.vibe!) ||
            t.moods.includes(prefs.vibe as MoodId)
        )
      : langMatched;

  // Never fall back outside selected language/mood if any matches exist
  const basePool = moodMatched.length > 0 ? moodMatched : langMatched;

  // 3. Strict Era match ("old" vs "trending", or "mix")
  const eraMatched =
    era === "mix" ? basePool : basePool.filter((t) => t.era === era);
  const eraPool = eraMatched.length > 0 ? eraMatched : basePool;

  // 4. Artist match if user selected or typed artist name(s)
  if (artists.length > 0) {
    const artistMatched = eraPool.filter((t) => {
      const lower = t.artist.toLowerCase();
      return artists.some((a) => lower.includes(a));
    });
    if (artistMatched.length > 0) {
      return artistMatched;
    }
    // Check across all eras within the same strict language+mood if era was too narrow
    const artistAcrossEras = basePool.filter((t) => {
      const lower = t.artist.toLowerCase();
      return artists.some((a) => lower.includes(a));
    });
    if (artistAcrossEras.length > 0) {
      return artistAcrossEras;
    }
  }

  return eraPool;
}

/**
 * Generates a shuffled, BPM-compatible party set strictly matching user preferences.
 */
export function generateCuratedSet(
  catalog: Track[],
  prefsOrVibe: Partial<PartyPreferences> | VibeId,
  energyCurveArg?: EnergyCurveId,
  hookIntensityArg?: HookIntensityId,
  targetCount = 25
): Track[] {
  const prefs: PartyPreferences =
    typeof prefsOrVibe === "string"
      ? {
          languages: ["all"],
          moods: [],
          era: "mix",
          artists: [],
          energyCurve: energyCurveArg ?? "warmup-peak",
          hookIntensity: hookIntensityArg ?? "fast-45",
        }
      : {
          languages: prefsOrVibe.languages ?? ["all"],
          moods: prefsOrVibe.moods ?? [],
          era: prefsOrVibe.era ?? "mix",
          artists: prefsOrVibe.artists ?? [],
          energyCurve: prefsOrVibe.energyCurve ?? energyCurveArg ?? "warmup-peak",
          hookIntensity:
            prefsOrVibe.hookIntensity ?? hookIntensityArg ?? "fast-45",
        };

  const legacyVibe =
    typeof prefsOrVibe === "string" ? prefsOrVibe : undefined;

  const strictPool = filterMatchingTracks(catalog, {
    ...prefs,
    vibe: legacyVibe,
  });

  // Always shuffle first so every party launch generates a fresh sequence
  const shuffled = shuffleArray(strictPool);

  // If strict pool is smaller than targetCount, do NOT dilute with other languages/moods!
  const selected = shuffled.slice(0, targetCount);

  let ordered: Track[];
  if (prefs.energyCurve === "warmup-peak") {
    // Rising energy with randomized +-8 jitter so songs still shuffle across launches
    ordered = [...selected].sort(
      (a, b) =>
        a.energy + (Math.random() * 16 - 8) - (b.energy + (Math.random() * 16 - 8))
    );
  } else if (prefs.energyCurve === "nonstop-peak") {
    const highEnergy = [...selected].sort(
      (a, b) =>
        b.energy + (Math.random() * 14 - 7) - (a.energy + (Math.random() * 14 - 7))
    );
    ordered = orderByBpmFlow(highEnergy);
  } else {
    // Chill & Groove: pure shuffled flow smoothed by BPM proximity
    ordered = orderByBpmFlow(selected);
  }

  return ordered.map((track) =>
    applyHookIntensity(track, prefs.hookIntensity)
  );
}

function orderByBpmFlow(tracks: Track[]): Track[] {
  if (tracks.length <= 2) return tracks;
  const remaining = [...tracks];
  // Start with a random pick from the top 3 candidates so opening track varies every time
  const startIdx = Math.floor(Math.random() * Math.min(3, remaining.length));
  const result: Track[] = [remaining.splice(startIdx, 1)[0]];

  while (remaining.length > 0) {
    const prev = result[result.length - 1];
    let bestIdx = 0;
    let bestCost = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const directDiff = Math.abs(cand.bpm - prev.bpm);
      const halfDiff = Math.abs(cand.bpm * 2 - prev.bpm);
      const doubleDiff = Math.abs(cand.bpm - prev.bpm * 2);
      const bpmCost = Math.min(directDiff, halfDiff, doubleDiff);
      const energyCost = Math.abs(cand.energy - prev.energy) * 0.35;
      const randomTieBreak = Math.random() * 6;
      const cost = bpmCost + energyCost + randomTieBreak;
      if (cost < bestCost) {
        bestCost = cost;
        bestIdx = i;
      }
    }
    result.push(remaining.splice(bestIdx, 1)[0]);
  }
  return result;
}

export function applyHookIntensity(
  track: Track,
  hookIntensity: HookIntensityId
): Track {
  if (hookIntensity === "full-track") {
    return {
      ...track,
      hookStartSec: track.hookStartSec,
      hookEndSec: Math.max(track.hookEndSec, track.fullDurationSec - 6),
    };
  }
  const desiredDuration = hookIntensity === "fast-45" ? 45 : 75;
  const maxEnd = Math.max(track.hookStartSec + 25, track.fullDurationSec - 8);
  const adjustedEnd = Math.min(maxEnd, track.hookStartSec + desiredDuration);
  return {
    ...track,
    hookEndSec: adjustedEnd,
  };
}

export function getEffectiveWindow(
  track: Track,
  hookIntensity: HookIntensityId,
  playFullSong: boolean
): { startSec: number; endSec: number } {
  if (playFullSong || hookIntensity === "full-track") {
    return {
      startSec: 0,
      endSec: Math.max(30, track.fullDurationSec - 2),
    };
  }
  const adjusted = applyHookIntensity(track, hookIntensity);
  return {
    startSec: adjusted.hookStartSec,
    endSec: adjusted.hookEndSec,
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
