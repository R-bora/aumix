export type LanguageId = "hindi" | "punjabi" | "english" | "all";

export type MoodId =
  | "dance"
  | "romantic"
  | "hiphop"
  | "house"
  | "retro"
  | "chill";

export type EraId = "trending" | "old" | "mix";

// Legacy vibe alias kept for compatibility with room snapshots & saved sets
export type VibeId =
  | "bollywood-punjabi"
  | "house-techno"
  | "hiphop-trap"
  | "throwback-2000s"
  | "pregame-chill"
  | MoodId;

export type EnergyCurveId = "warmup-peak" | "nonstop-peak" | "chill-groove";

export type HookIntensityId = "fast-45" | "balanced-75" | "full-track";

export type AudioEngineMode = "youtube" | "webaudio";

export type CrossfadeDuration = 3 | 5 | 8;

export type DeckId = "A" | "B";

export interface PartyPreferences {
  languages: LanguageId[];
  moods: MoodId[];
  era: EraId;
  artists: string[];
  energyCurve: EnergyCurveId;
  hookIntensity: HookIntensityId;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  youtubeId: string;
  bpm: number;
  energy: number; // 1 - 100
  language: Exclude<LanguageId, "all">;
  moods: MoodId[];
  era: Exclude<EraId, "mix">;
  year: number;
  vibeTags: VibeId[];
  hookStartSec: number;
  hookEndSec: number;
  fullDurationSec: number;
  brokenCount?: number;
  isBroken?: boolean;
  feedbackCount?: number;
  // Optional local Web Audio file source
  localObjectUrl?: string;
  sourceType?: "youtube" | "local" | "synth";
  synthPreset?: number;
}

export interface QueueTrack extends Track {
  queueItemId: string;
  upvotes: number;
  downvotes: number;
  score: number;
  suggestedBy?: string;
  votedByClient?: "up" | "down" | null;
}

export interface DeckState {
  deckId: DeckId;
  track: Track | null;
  volume: number; // 0 - 100
  currentTime: number; // seconds
  duration: number; // seconds
  isPlaying: boolean;
  isReady: boolean;
  isBuffering: boolean;
  playFullSong: boolean;
  effectiveStartSec: number;
  effectiveEndSec: number;
  eqLowGain: number; // -12 to +6 dB (Web Audio mode)
  eqHighGain: number; // -12 to +6 dB (Web Audio mode)
}

export interface RoomSnapshot {
  code: string;
  vibe: VibeId;
  languages: LanguageId[];
  moods: MoodId[];
  era: EraId;
  artists: string[];
  energyCurve: EnergyCurveId;
  hookIntensity: HookIntensityId;
  crossfadeSec: CrossfadeDuration;
  activeTrack: Track | null;
  hookRemainingSec: number;
  isPlaying: boolean;
  activeGuests: number;
  vetoCount: number;
  vetoThreshold: number;
  vetoWindowExpiresAt: number | null;
  emergencySkipToken: number;
  queue: QueueTrack[];
  updatedAt: number;
}

export interface SavedPartySetRecord {
  id: string;
  userEmail: string;
  name: string;
  vibe: VibeId;
  languages?: LanguageId[];
  moods?: MoodId[];
  era?: EraId;
  artists?: string[];
  energyCurve: EnergyCurveId;
  hookIntensity: HookIntensityId;
  trackIds: string[];
  createdAt: string;
}

export interface VibeOption {
  id: VibeId;
  title: string;
  subtitle: string;
  bpmRange: string;
  accentFrom: string;
  accentTo: string;
  badge: string;
}
