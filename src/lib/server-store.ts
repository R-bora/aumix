import fs from "node:fs";
import path from "node:path";
import { SEED_TRACKS } from "@/lib/seed-tracks";
import { generateCuratedSet } from "@/lib/set-generator";
import {
  CrossfadeDuration,
  EnergyCurveId,
  EraId,
  HookIntensityId,
  LanguageId,
  MoodId,
  QueueTrack,
  RoomSnapshot,
  SavedPartySetRecord,
  Track,
  VibeId,
} from "@/types/aumix";

interface InternalRoom {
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
  queue: QueueTrack[];
  guestHeartbeats: Map<string, number>;
  vetoVoters: Map<string, number>; // guestId -> timestamp
  vetoWindowStart: number | null;
  emergencySkipToken: number;
  updatedAt: number;
}

interface PersistedData {
  tracks: Track[];
  savedSets: SavedPartySetRecord[];
  feedbackLog: Array<{
    trackId: string;
    action: string;
    timestampSec: number;
    deltaSec: number;
    createdAt: string;
  }>;
}

type RoomListener = (snapshot: RoomSnapshot) => void;

interface GlobalAumixState {
  tracks: Map<string, Track>;
  rooms: Map<string, InternalRoom>;
  savedSets: SavedPartySetRecord[];
  feedbackLog: PersistedData["feedbackLog"];
  listeners: Map<string, Set<RoomListener>>;
  initialized: boolean;
}

const DATA_FILE = path.join(process.cwd(), ".aumix-data.json");

function getGlobalState(): GlobalAumixState {
  const g = globalThis as unknown as { __aumixState?: GlobalAumixState };
  if (!g.__aumixState) {
    g.__aumixState = {
      tracks: new Map<string, Track>(),
      rooms: new Map<string, InternalRoom>(),
      savedSets: [],
      feedbackLog: [],
      listeners: new Map<string, Set<RoomListener>>(),
      initialized: false,
    };
  }
  if (!g.__aumixState.initialized) {
    initStore(g.__aumixState);
  }
  return g.__aumixState;
}

function initStore(state: GlobalAumixState) {
  for (const t of SEED_TRACKS) {
    state.tracks.set(t.id, { ...t });
  }
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (Array.isArray(parsed.tracks)) {
        for (const t of parsed.tracks) {
          state.tracks.set(t.id, t);
        }
      }
      if (Array.isArray(parsed.savedSets)) {
        state.savedSets = parsed.savedSets;
      }
      if (Array.isArray(parsed.feedbackLog)) {
        state.feedbackLog = parsed.feedbackLog.slice(-500);
      }
    }
  } catch {
    // Ignore corrupt cache and use fresh seed data
  }
  state.initialized = true;
}

function persistToDisk(state: GlobalAumixState) {
  try {
    const payload: PersistedData = {
      tracks: Array.from(state.tracks.values()),
      savedSets: state.savedSets,
      feedbackLog: state.feedbackLog.slice(-500),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(payload, null, 2), "utf-8");
  } catch {
    // Best-effort persistence on read-only environments
  }
}

export function getAllTracks(): Track[] {
  const state = getGlobalState();
  return Array.from(state.tracks.values());
}

export function getTrackById(id: string): Track | undefined {
  return getGlobalState().tracks.get(id);
}

export function searchTracks(query: string): Track[] {
  const q = query.trim().toLowerCase();
  const all = getAllTracks().filter((t) => !t.isBroken);
  if (!q) return all.slice(0, 20);
  return all
    .filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.vibeTags.some((v) => v.toLowerCase().includes(q))
    )
    .slice(0, 20);
}

export function recordTrackFeedback(
  trackId: string,
  action: "SCRUB_BACK" | "SCRUB_FORWARD" | "EARLY_SKIP" | "HOOK_CONFIRMED",
  timestampSec: number,
  deltaSec = 0
): Track | null {
  const state = getGlobalState();
  const track = state.tracks.get(trackId);
  if (!track) return null;

  const updated: Track = { ...track };
  updated.feedbackCount = (updated.feedbackCount ?? 0) + 1;

  // Refine optimal hook cut-points with gentle damped adaptation
  if (action === "SCRUB_BACK") {
    const shift = Math.max(-10, Math.min(-2, deltaSec || -4));
    updated.hookStartSec = Math.max(
      10,
      Math.round(updated.hookStartSec + shift * 0.35)
    );
  } else if (action === "SCRUB_FORWARD") {
    const shift = Math.min(10, Math.max(2, deltaSec || 4));
    updated.hookStartSec = Math.min(
      Math.max(15, updated.hookEndSec - 25),
      Math.round(updated.hookStartSec + shift * 0.35)
    );
  } else if (action === "EARLY_SKIP") {
    // Guests/DJ skipped early -> tighten hookEndSec slightly toward current timestamp
    if (timestampSec > updated.hookStartSec + 18 && timestampSec < updated.hookEndSec) {
      updated.hookEndSec = Math.round(
        updated.hookEndSec * 0.8 + timestampSec * 0.2
      );
    }
  }

  state.tracks.set(trackId, updated);
  state.feedbackLog.push({
    trackId,
    action,
    timestampSec,
    deltaSec,
    createdAt: new Date().toISOString(),
  });
  persistToDisk(state);
  return updated;
}

export function reportBrokenTrack(trackId: string): Track | null {
  const state = getGlobalState();
  const track = state.tracks.get(trackId);
  if (!track) return null;

  const nextCount = (track.brokenCount ?? 0) + 1;
  const updated: Track = {
    ...track,
    brokenCount: nextCount,
    isBroken: nextCount >= 2,
  };
  state.tracks.set(trackId, updated);
  persistToDisk(state);
  return updated;
}

function generateRoomCode(state: GlobalAumixState): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  for (let attempt = 0; attempt < 30; attempt++) {
    const digits =
      attempt < 15
        ? `${Math.floor(10 + Math.random() * 90)}`
        : `${chars[Math.floor(Math.random() * chars.length)]}${chars[Math.floor(Math.random() * chars.length)]}`;
    const code = `AMX-${digits}`;
    if (!state.rooms.has(code)) return code;
  }
  return `AMX-${Math.floor(100 + Math.random() * 900)}`;
}

function toQueueItems(tracks: Track[]): QueueTrack[] {
  return tracks.map((t, idx) => ({
    ...t,
    queueItemId: `qi-${t.id}-${Date.now()}-${idx}`,
    upvotes: 0,
    downvotes: 0,
    score: 0,
  }));
}

function pruneGuestState(room: InternalRoom) {
  const now = Date.now();
  for (const [guestId, lastSeen] of room.guestHeartbeats.entries()) {
    if (now - lastSeen > 45_000) {
      room.guestHeartbeats.delete(guestId);
    }
  }
  if (room.vetoWindowStart && now - room.vetoWindowStart > 15_000) {
    room.vetoVoters.clear();
    room.vetoWindowStart = null;
  }
}

export function toRoomSnapshot(room: InternalRoom): RoomSnapshot {
  pruneGuestState(room);
  const activeGuests = Math.max(1, room.guestHeartbeats.size);
  const vetoThreshold = Math.floor(activeGuests / 2) + 1;
  return {
    code: room.code,
    vibe: room.vibe,
    languages: room.languages,
    moods: room.moods,
    era: room.era,
    artists: room.artists,
    energyCurve: room.energyCurve,
    hookIntensity: room.hookIntensity,
    crossfadeSec: room.crossfadeSec,
    activeTrack: room.activeTrack,
    hookRemainingSec: room.hookRemainingSec,
    isPlaying: room.isPlaying,
    activeGuests,
    vetoCount: room.vetoVoters.size,
    vetoThreshold,
    vetoWindowExpiresAt: room.vetoWindowStart
      ? room.vetoWindowStart + 15_000
      : null,
    emergencySkipToken: room.emergencySkipToken,
    queue: [...room.queue],
    updatedAt: room.updatedAt,
  };
}

function broadcastRoom(code: string, room: InternalRoom) {
  const state = getGlobalState();
  const listeners = state.listeners.get(code);
  if (!listeners || listeners.size === 0) return;
  const snapshot = toRoomSnapshot(room);
  for (const cb of listeners) {
    try {
      cb(snapshot);
    } catch {
      // Ignore closed stream listeners
    }
  }
}

export function createRoom(params: {
  vibe?: VibeId;
  languages?: LanguageId[];
  moods?: MoodId[];
  era?: EraId;
  artists?: string[];
  energyCurve: EnergyCurveId;
  hookIntensity: HookIntensityId;
  crossfadeSec?: CrossfadeDuration;
  preferredCode?: string;
}): RoomSnapshot {
  const state = getGlobalState();
  const requested = params.preferredCode?.trim().toUpperCase();
  const code =
    requested && !state.rooms.has(requested)
      ? requested
      : generateRoomCode(state);

  const languages: LanguageId[] =
    params.languages && params.languages.length > 0 ? params.languages : ["hindi"];
  const moods: MoodId[] =
    params.moods && params.moods.length > 0 ? params.moods : ["dance"];
  const era: EraId = params.era ?? "mix";
  const artists: string[] = params.artists ?? [];
  const vibe: VibeId = params.vibe ?? moods[0] ?? "bollywood-punjabi";

  const curated = generateCuratedSet(
    getAllTracks(),
    {
      languages,
      moods,
      era,
      artists,
      energyCurve: params.energyCurve,
      hookIntensity: params.hookIntensity,
    },
    params.energyCurve,
    params.hookIntensity,
    25
  );
  const [firstTrack, ...restTracks] = curated;

  const room: InternalRoom = {
    code,
    vibe,
    languages,
    moods,
    era,
    artists,
    energyCurve: params.energyCurve,
    hookIntensity: params.hookIntensity,
    crossfadeSec: params.crossfadeSec ?? 5,
    activeTrack: firstTrack ?? null,
    hookRemainingSec: firstTrack
      ? Math.max(10, firstTrack.hookEndSec - firstTrack.hookStartSec)
      : 45,
    isPlaying: true,
    queue: toQueueItems(restTracks),
    guestHeartbeats: new Map(),
    vetoVoters: new Map(),
    vetoWindowStart: null,
    emergencySkipToken: 0,
    updatedAt: Date.now(),
  };

  state.rooms.set(code, room);
  return toRoomSnapshot(room);
}

export function getOrCreateRoom(code: string): RoomSnapshot | null {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  const existing = state.rooms.get(normalized);
  if (existing) {
    return toRoomSnapshot(existing);
  }
  return null;
}

export function registerGuestHeartbeat(
  code: string,
  guestId: string
): RoomSnapshot | null {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  const room = state.rooms.get(normalized);
  if (!room) return null;

  const hadGuest = room.guestHeartbeats.has(guestId);
  room.guestHeartbeats.set(guestId, Date.now());
  if (!hadGuest) {
    room.updatedAt = Date.now();
    broadcastRoom(normalized, room);
  }
  return toRoomSnapshot(room);
}

export function syncHostRoomState(
  code: string,
  payload: {
    activeTrack?: Track | null;
    hookRemainingSec?: number;
    isPlaying?: boolean;
    crossfadeSec?: CrossfadeDuration;
    queue?: QueueTrack[];
    vibe?: VibeId;
    languages?: LanguageId[];
    moods?: MoodId[];
    era?: EraId;
    artists?: string[];
    energyCurve?: EnergyCurveId;
    hookIntensity?: HookIntensityId;
  }
): RoomSnapshot | null {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  let room = state.rooms.get(normalized);

  if (!room) {
    room = {
      code: normalized,
      vibe: payload.vibe ?? "bollywood-punjabi",
      languages: payload.languages ?? ["hindi"],
      moods: payload.moods ?? ["dance"],
      era: payload.era ?? "mix",
      artists: payload.artists ?? [],
      energyCurve: payload.energyCurve ?? "warmup-peak",
      hookIntensity: payload.hookIntensity ?? "fast-45",
      crossfadeSec: payload.crossfadeSec ?? 5,
      activeTrack: payload.activeTrack ?? null,
      hookRemainingSec: payload.hookRemainingSec ?? 45,
      isPlaying: payload.isPlaying ?? true,
      queue: payload.queue ?? [],
      guestHeartbeats: new Map(),
      vetoVoters: new Map(),
      vetoWindowStart: null,
      emergencySkipToken: 0,
      updatedAt: Date.now(),
    };
    state.rooms.set(normalized, room);
  } else {
    if (payload.activeTrack !== undefined) {
      if (room.activeTrack?.id !== payload.activeTrack?.id) {
        room.vetoVoters.clear();
        room.vetoWindowStart = null;
      }
      room.activeTrack = payload.activeTrack;
    }
    if (payload.hookRemainingSec !== undefined) {
      room.hookRemainingSec = payload.hookRemainingSec;
    }
    if (payload.isPlaying !== undefined) {
      room.isPlaying = payload.isPlaying;
    }
    if (payload.crossfadeSec !== undefined) {
      room.crossfadeSec = payload.crossfadeSec;
    }
    if (payload.queue !== undefined) {
      room.queue = payload.queue;
    }
    if (payload.vibe) room.vibe = payload.vibe;
    if (payload.languages) room.languages = payload.languages;
    if (payload.moods) room.moods = payload.moods;
    if (payload.era) room.era = payload.era;
    if (payload.artists) room.artists = payload.artists;
    if (payload.energyCurve) room.energyCurve = payload.energyCurve;
    if (payload.hookIntensity) room.hookIntensity = payload.hookIntensity;
    room.updatedAt = Date.now();
  }

  broadcastRoom(normalized, room);
  return toRoomSnapshot(room);
}

export function voteRoomQueueItem(
  code: string,
  queueItemId: string,
  direction: "up" | "down"
): RoomSnapshot | null {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  const room = state.rooms.get(normalized);
  if (!room) return null;

  room.queue = room.queue.map((item) => {
    if (item.queueItemId !== queueItemId) return item;
    const upvotes = item.upvotes + (direction === "up" ? 1 : 0);
    const downvotes = item.downvotes + (direction === "down" ? 1 : 0);
    return {
      ...item,
      upvotes,
      downvotes,
      score: upvotes - downvotes,
    };
  });

  // Dynamically re-sort upcoming playlist by crowd score (descending), preserving relative order on ties
  room.queue.sort((a, b) => b.score - a.score);
  room.updatedAt = Date.now();
  broadcastRoom(normalized, room);
  return toRoomSnapshot(room);
}

export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const seg = url.pathname.replace("/", "").slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    const v = url.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const parts = url.pathname.split("/").filter(Boolean);
    const embedIdx = parts.findIndex((p) => p === "embed" || p === "shorts");
    if (embedIdx >= 0 && parts[embedIdx + 1]) {
      const seg = parts[embedIdx + 1].slice(0, 11);
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function suggestTrackToRoom(
  code: string,
  payload: {
    trackId?: string;
    customTitle?: string;
    customArtist?: string;
    youtubeUrlOrId?: string;
    suggestedBy?: string;
  }
): RoomSnapshot | null {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  const room = state.rooms.get(normalized);
  if (!room) return null;

  let baseTrack: Track | undefined;
  if (payload.trackId) {
    baseTrack = state.tracks.get(payload.trackId);
  }

  if (!baseTrack && payload.customTitle) {
    const parsedYt = payload.youtubeUrlOrId
      ? extractYoutubeId(payload.youtubeUrlOrId)
      : null;
    const estDuration = 210;
    const estHookStart = 45;
    const estHookEnd = 100;
    const newId = `trk-guest-${Date.now()}`;
    baseTrack = {
      id: newId,
      title: payload.customTitle.trim(),
      artist: payload.customArtist?.trim() || "Crowd Request",
      youtubeId: parsedYt ?? "k4yXQkG2s1E",
      bpm: 124,
      energy: 88,
      language:
        room.languages[0] && room.languages[0] !== "all"
          ? room.languages[0]
          : "hindi",
      moods: room.moods.length > 0 ? room.moods : ["dance"],
      era: room.era === "old" ? "old" : "trending",
      year: 2024,
      vibeTags: [room.vibe],
      hookStartSec: estHookStart,
      hookEndSec: estHookEnd,
      fullDurationSec: estDuration,
      synthPreset: Math.floor(Math.random() * 5),
    };
    state.tracks.set(newId, baseTrack);
    persistToDisk(state);
  }

  if (!baseTrack) return null;

  const newQueueItem: QueueTrack = {
    ...baseTrack,
    queueItemId: `qi-${baseTrack.id}-${Date.now()}`,
    upvotes: 1,
    downvotes: 0,
    score: 1,
    suggestedBy: payload.suggestedBy?.trim() || "Party Guest",
  };

  room.queue.push(newQueueItem);
  room.queue.sort((a, b) => b.score - a.score);
  room.updatedAt = Date.now();
  broadcastRoom(normalized, room);
  return toRoomSnapshot(room);
}

export function triggerGuestVeto(
  code: string,
  guestId: string
): { snapshot: RoomSnapshot; triggered: boolean } | null {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  const room = state.rooms.get(normalized);
  if (!room) return null;

  const now = Date.now();
  room.guestHeartbeats.set(guestId, now);
  pruneGuestState(room);

  if (!room.vetoWindowStart || now - room.vetoWindowStart > 15_000) {
    room.vetoWindowStart = now;
    room.vetoVoters.clear();
  }
  room.vetoVoters.set(guestId, now);

  const activeGuests = Math.max(1, room.guestHeartbeats.size);
  const vetoThreshold = Math.floor(activeGuests / 2) + 1;
  const ratio = room.vetoVoters.size / activeGuests;
  let triggered = false;

  if (room.vetoVoters.size >= vetoThreshold && ratio > 0.5) {
    triggered = true;
    room.emergencySkipToken += 1;
    room.vetoVoters.clear();
    room.vetoWindowStart = null;
  }

  room.updatedAt = now;
  broadcastRoom(normalized, room);
  return { snapshot: toRoomSnapshot(room), triggered };
}

export function subscribeRoomEvents(
  code: string,
  listener: RoomListener
): () => void {
  const normalized = code.trim().toUpperCase();
  const state = getGlobalState();
  let set = state.listeners.get(normalized);
  if (!set) {
    set = new Set();
    state.listeners.set(normalized, set);
  }
  set.add(listener);
  return () => {
    const current = state.listeners.get(normalized);
    current?.delete(listener);
  };
}

export function getSavedSets(userEmail?: string): SavedPartySetRecord[] {
  const state = getGlobalState();
  if (!userEmail) return state.savedSets;
  return state.savedSets.filter((s) => s.userEmail === userEmail);
}

export function savePartySet(input: {
  userEmail: string;
  name: string;
  vibe: VibeId;
  energyCurve: EnergyCurveId;
  hookIntensity: HookIntensityId;
  trackIds: string[];
}): SavedPartySetRecord {
  const state = getGlobalState();
  const record: SavedPartySetRecord = {
    id: `set-${Date.now()}`,
    userEmail: input.userEmail,
    name: input.name,
    vibe: input.vibe,
    energyCurve: input.energyCurve,
    hookIntensity: input.hookIntensity,
    trackIds: input.trackIds,
    createdAt: new Date().toISOString(),
  };
  state.savedSets.unshift(record);
  persistToDisk(state);
  return record;
}
