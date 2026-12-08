import {
  EnergyCurveId,
  HookIntensityId,
  Track,
  VibeId,
} from "@/types/aumix";

/**
 * Generates a curated 25-track party set ordered by compatible energy and BPM flow.
 */
export function generateCuratedSet(
  catalog: Track[],
  vibe: VibeId,
  energyCurve: EnergyCurveId,
  hookIntensity: HookIntensityId,
  targetCount = 25
): Track[] {
  const usable = catalog.filter((t) => !t.isBroken);
  const primary = usable.filter((t) => t.vibeTags.includes(vibe));
  const secondary = usable.filter((t) => !t.vibeTags.includes(vibe));

  // Prioritize primary vibe tracks, then blend compatible energy/BPM tracks to reach 25
  const scoreTrack = (t: Track, isPrimary: boolean) => {
    let score = isPrimary ? 100 : 20;
    if (energyCurve === "nonstop-peak") {
      score += t.energy * 0.8 + t.bpm * 0.1;
    } else if (energyCurve === "chill-groove") {
      score += (100 - Math.abs(t.energy - 76)) * 0.8;
    } else {
      score += t.energy * 0.5;
    }
    return score;
  };

  const rankedPrimary = [...primary].sort(
    (a, b) => scoreTrack(b, true) - scoreTrack(a, true)
  );
  const rankedSecondary = [...secondary].sort(
    (a, b) => scoreTrack(b, false) - scoreTrack(a, false)
  );

  const combined = [...rankedPrimary, ...rankedSecondary].slice(0, targetCount);

  // Order tracks according to the chosen Energy Curve & smooth BPM progression
  let ordered: Track[];
  if (energyCurve === "warmup-peak") {
    // Rising energy ramp: lower energy/BPM first -> peak bangers at climax -> high sustain
    ordered = [...combined].sort((a, b) => {
      const aPrimary = a.vibeTags.includes(vibe) ? 0 : 8;
      const bPrimary = b.vibeTags.includes(vibe) ? 0 : 8;
      return a.energy + aPrimary - (b.energy + bPrimary);
    });
    // Ensure first track is still from the selected primary vibe
    const firstPrimaryIdx = ordered.findIndex((t) => t.vibeTags.includes(vibe));
    if (firstPrimaryIdx > 0) {
      const [first] = ordered.splice(firstPrimaryIdx, 1);
      ordered.unshift(first);
    }
  } else if (energyCurve === "nonstop-peak") {
    // Highest energy first, interleave by BPM proximity for seamless transitions
    const sorted = [...combined].sort((a, b) => b.energy - a.energy);
    ordered = orderByBpmFlow(sorted);
  } else {
    // Chill & Groove: moderate energy, smooth BPM wave
    const sorted = [...combined].sort(
      (a, b) => Math.abs(a.energy - 78) - Math.abs(b.energy - 78)
    );
    ordered = orderByBpmFlow(sorted);
  }

  // Apply Hook Intensity window scaling without mutating original catalog items
  return ordered.map((track) => applyHookIntensity(track, hookIntensity));
}

function orderByBpmFlow(tracks: Track[]): Track[] {
  if (tracks.length <= 2) return tracks;
  const remaining = [...tracks];
  const result: Track[] = [remaining.shift()!];

  while (remaining.length > 0) {
    const prev = result[result.length - 1];
    let bestIdx = 0;
    let bestCost = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      // Treat half-time / double-time BPM as compatible (e.g. 75 vs 150 BPM)
      const directDiff = Math.abs(cand.bpm - prev.bpm);
      const halfDiff = Math.abs(cand.bpm * 2 - prev.bpm);
      const doubleDiff = Math.abs(cand.bpm - prev.bpm * 2);
      const bpmCost = Math.min(directDiff, halfDiff, doubleDiff);
      const energyCost = Math.abs(cand.energy - prev.energy) * 0.4;
      const cost = bpmCost + energyCost;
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
