"use client";

import { create } from "zustand";
import {
  AudioEngineMode,
  CrossfadeDuration,
  DeckId,
  DeckState,
  EnergyCurveId,
  EraId,
  HookIntensityId,
  LanguageId,
  MoodId,
  QueueTrack,
  Track,
  VibeId,
} from "@/types/aumix";
import { SEED_TRACKS } from "@/lib/seed-tracks";
import { generateCuratedSet, getEffectiveWindow } from "@/lib/set-generator";

function createEmptyDeck(deckId: DeckId): DeckState {
  return {
    deckId,
    track: null,
    volume: deckId === "A" ? 100 : 0,
    currentTime: 0,
    duration: 180,
    isPlaying: false,
    isReady: false,
    isBuffering: false,
    playFullSong: false,
    effectiveStartSec: 0,
    effectiveEndSec: 60,
    eqLowGain: 0,
    eqHighGain: 0,
  };
}

function makeDeckForTrack(
  deckId: DeckId,
  track: Track | null,
  hookIntensity: HookIntensityId,
  volume: number,
  isPlaying: boolean
): DeckState {
  if (!track) return createEmptyDeck(deckId);
  const { startSec, endSec } = getEffectiveWindow(track, hookIntensity, false);
  return {
    deckId,
    track,
    volume,
    currentTime: startSec,
    duration: track.fullDurationSec,
    isPlaying,
    isReady: true,
    isBuffering: false,
    playFullSong: hookIntensity === "full-track",
    effectiveStartSec: startSec,
    effectiveEndSec: endSec,
    eqLowGain: 0,
    eqHighGain: 0,
  };
}

export interface UserSession {
  name: string;
  email: string;
  provider: "google" | "guest";
}

interface AumixStoreState {
  // Deck & playback state
  deckA: DeckState;
  deckB: DeckState;
  activeDeck: DeckId;
  audioMode: AudioEngineMode;
  crossfadeSec: CrossfadeDuration;
  isCrossfading: boolean;
  crossfadeProgress: number; // 0..1

  // Set configuration (strictly enforced throughout party)
  vibe: VibeId;
  languages: LanguageId[];
  moods: MoodId[];
  era: EraId;
  artists: string[];
  energyCurve: EnergyCurveId;
  hookIntensity: HookIntensityId;
  queue: QueueTrack[];
  history: Track[];
  catalog: Track[];

  // Multiplayer room state
  roomCode: string;
  activeGuests: number;
  vetoCount: number;
  vetoThreshold: number;
  vetoWindowExpiresAt: number | null;
  lastEmergencySkipToken: number;

  // Device & UX resilience
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  oledDimMode: boolean;
  userSession: UserSession | null;
  statusBanner: string | null;

  // Actions
  setCatalog: (tracks: Track[]) => void;
  initPartySession: (params: {
    vibe?: VibeId;
    languages?: LanguageId[];
    moods?: MoodId[];
    era?: EraId;
    artists?: string[];
    energyCurve: EnergyCurveId;
    hookIntensity: HookIntensityId;
    roomCode: string;
    tracks?: Track[];
    queue?: QueueTrack[];
    autoPlay?: boolean;
  }) => void;
  setActiveDeck: (deckId: DeckId) => void;
  updateDeck: (deckId: DeckId, patch: Partial<DeckState>) => void;
  setAudioMode: (mode: AudioEngineMode) => void;
  setCrossfadeSec: (sec: CrossfadeDuration) => void;
  setCrossfadeProgress: (isCrossfading: boolean, progress: number) => void;
  togglePlayFullSong: (deckId?: DeckId) => void;
  updateHookWindow: (deckId: DeckId, startSec: number, endSec: number) => void;
  cueTrackOnStandby: (track: Track) => void;
  replaceStandbyTrack: () => void;
  reshuffleQueue: () => void;
  swapDecksAfterCrossfade: () => void;
  setQueue: (queue: QueueTrack[]) => void;
  addLocalTracksToQueue: (tracks: Track[]) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  removeFromQueue: (queueItemId: string) => void;
  updateRoomTelemetry: (patch: {
    activeGuests?: number;
    vetoCount?: number;
    vetoThreshold?: number;
    vetoWindowExpiresAt?: number | null;
    lastEmergencySkipToken?: number;
  }) => void;
  setWakeLockStatus: (active: boolean, supported: boolean) => void;
  setOledDimMode: (dim: boolean) => void;
  setUserSession: (user: UserSession | null) => void;
  setStatusBanner: (msg: string | null) => void;
  updateTrackInState: (updated: Track) => void;
}

export const useAumixStore = create<AumixStoreState>((set, get) => ({
  deckA: createEmptyDeck("A"),
  deckB: createEmptyDeck("B"),
  activeDeck: "A",
  audioMode: "youtube",
  crossfadeSec: 5,
  isCrossfading: false,
  crossfadeProgress: 0,

  vibe: "bollywood-punjabi",
  languages: ["hindi"],
  moods: ["dance"],
  era: "mix",
  artists: [],
  energyCurve: "warmup-peak",
  hookIntensity: "fast-45",
  queue: [],
  history: [],
  catalog: SEED_TRACKS,

  roomCode: "AMX-79",
  activeGuests: 1,
  vetoCount: 0,
  vetoThreshold: 1,
  vetoWindowExpiresAt: null,
  lastEmergencySkipToken: 0,

  wakeLockActive: false,
  wakeLockSupported: false,
  oledDimMode: false,
  userSession: null,
  statusBanner: null,

  setCatalog: (tracks) => set({ catalog: tracks }),

  initPartySession: ({
    vibe,
    languages = ["hindi"],
    moods = ["dance"],
    era = "mix",
    artists = [],
    energyCurve,
    hookIntensity,
    roomCode,
    tracks,
    queue: providedQueue,
    autoPlay = true,
  }) => {
    const sourceCatalog = tracks ?? get().catalog;
    const curated = generateCuratedSet(
      sourceCatalog,
      {
        languages,
        moods,
        era,
        artists,
        energyCurve,
        hookIntensity,
      },
      energyCurve,
      hookIntensity,
      25
    );

    let firstTrack: Track | null = curated[0] ?? null;
    let secondTrack: Track | null = curated[1] ?? null;
    let remainingQueue: QueueTrack[] = [];

    if (providedQueue && providedQueue.length > 0) {
      firstTrack = curated[0] ?? providedQueue[0] ?? null;
      secondTrack = providedQueue[0] ?? curated[1] ?? null;
      remainingQueue = providedQueue.slice(1);
    } else {
      remainingQueue = curated.slice(2).map((t, idx) => ({
        ...t,
        queueItemId: `qi-${t.id}-${Date.now()}-${idx}`,
        upvotes: 0,
        downvotes: 0,
        score: 0,
      }));
    }

    set({
      vibe: vibe ?? moods[0] ?? "bollywood-punjabi",
      languages,
      moods,
      era,
      artists,
      energyCurve,
      hookIntensity,
      roomCode,
      activeDeck: "A",
      isCrossfading: false,
      crossfadeProgress: 0,
      history: [],
      deckA: makeDeckForTrack("A", firstTrack, hookIntensity, 100, autoPlay),
      deckB: makeDeckForTrack("B", secondTrack, hookIntensity, 0, false),
      queue: remainingQueue,
    });
  },

  setActiveDeck: (deckId) => set({ activeDeck: deckId }),

  updateDeck: (deckId, patch) =>
    set((state) => {
      if (deckId === "A") {
        return { deckA: { ...state.deckA, ...patch } };
      }
      return { deckB: { ...state.deckB, ...patch } };
    }),

  setAudioMode: (audioMode) => set({ audioMode }),

  setCrossfadeSec: (crossfadeSec) => set({ crossfadeSec }),

  setCrossfadeProgress: (isCrossfading, crossfadeProgress) =>
    set({ isCrossfading, crossfadeProgress }),

  togglePlayFullSong: (targetDeckId) =>
    set((state) => {
      const deckId = targetDeckId ?? state.activeDeck;
      const deck = deckId === "A" ? state.deckA : state.deckB;
      if (!deck.track) return state;
      const nextFull = !deck.playFullSong;
      const { startSec, endSec } = getEffectiveWindow(
        deck.track,
        state.hookIntensity,
        nextFull
      );
      const updatedDeck: DeckState = {
        ...deck,
        playFullSong: nextFull,
        effectiveStartSec: nextFull ? deck.effectiveStartSec : startSec,
        effectiveEndSec: endSec,
      };
      return deckId === "A" ? { deckA: updatedDeck } : { deckB: updatedDeck };
    }),

  updateHookWindow: (deckId, startSec, endSec) =>
    set((state) => {
      const deck = deckId === "A" ? state.deckA : state.deckB;
      if (!deck.track) return state;
      const safeStart = Math.max(0, Math.min(startSec, endSec - 12));
      const safeEnd = Math.min(
        Math.max(safeStart + 12, endSec),
        Math.max(30, deck.duration - 1)
      );
      const updatedTrack: Track = {
        ...deck.track,
        hookStartSec: Math.round(safeStart),
        hookEndSec: Math.round(safeEnd),
      };
      const updatedDeck: DeckState = {
        ...deck,
        track: updatedTrack,
        effectiveStartSec: Math.round(safeStart),
        effectiveEndSec: Math.round(safeEnd),
      };
      return deckId === "A" ? { deckA: updatedDeck } : { deckB: updatedDeck };
    }),

  cueTrackOnStandby: (track) =>
    set((state) => {
      const standbyId: DeckId = state.activeDeck === "A" ? "B" : "A";
      const oldStandby = standbyId === "A" ? state.deckA : state.deckB;
      const nextDeck = makeDeckForTrack(
        standbyId,
        track,
        state.hookIntensity,
        0,
        false
      );
      const filteredQueue = state.queue.filter((q) => q.id !== track.id);
      const reQueued = oldStandby.track
        ? [
            {
              ...oldStandby.track,
              queueItemId: `qi-requeue-${oldStandby.track.id}-${Date.now()}`,
              upvotes: 0,
              downvotes: 0,
              score: 0,
            },
            ...filteredQueue,
          ]
        : filteredQueue;
      return {
        queue: reQueued,
        ...(standbyId === "A" ? { deckA: nextDeck } : { deckB: nextDeck }),
      };
    }),

  replaceStandbyTrack: () =>
    set((state) => {
      const standbyId: DeckId = state.activeDeck === "A" ? "B" : "A";
      const [nextQueued, ...rest] = state.queue;
      if (!nextQueued) return state;
      const nextDeck = makeDeckForTrack(
        standbyId,
        nextQueued,
        state.hookIntensity,
        0,
        false
      );
      return {
        queue: rest,
        ...(standbyId === "A" ? { deckA: nextDeck } : { deckB: nextDeck }),
      };
    }),

  reshuffleQueue: () =>
    set((state) => {
      const activeTrackId =
        (state.activeDeck === "A" ? state.deckA.track?.id : state.deckB.track?.id) ??
        null;
      const fresh = generateCuratedSet(
        state.catalog,
        {
          languages: state.languages,
          moods: state.moods,
          era: state.era,
          artists: state.artists,
          energyCurve: state.energyCurve,
          hookIntensity: state.hookIntensity,
        },
        state.energyCurve,
        state.hookIntensity,
        25
      ).filter((t) => t.id !== activeTrackId);

      const [nextStandby, ...rest] = fresh;
      const standbyId: DeckId = state.activeDeck === "A" ? "B" : "A";
      const nextQueue: QueueTrack[] = rest.map((t, idx) => ({
        ...t,
        queueItemId: `qi-reshuffle-${t.id}-${Date.now()}-${idx}`,
        upvotes: 0,
        downvotes: 0,
        score: 0,
      }));
      const nextStandbyDeck = makeDeckForTrack(
        standbyId,
        nextStandby ?? null,
        state.hookIntensity,
        0,
        false
      );
      return {
        queue: nextQueue,
        ...(standbyId === "A"
          ? { deckA: nextStandbyDeck }
          : { deckB: nextStandbyDeck }),
      };
    }),

  swapDecksAfterCrossfade: () =>
    set((state) => {
      const outgoingId = state.activeDeck;
      const incomingId: DeckId = outgoingId === "A" ? "B" : "A";
      const outgoingDeck = outgoingId === "A" ? state.deckA : state.deckB;
      const incomingDeck = incomingId === "A" ? state.deckA : state.deckB;

      const nextHistory = outgoingDeck.track
        ? [outgoingDeck.track, ...state.history].slice(0, 30)
        : state.history;

      const [nextQueued, ...restQueue] = state.queue;
      let upcomingTrack: Track | null = nextQueued ?? null;
      let nextQueue = restQueue;

      // Auto-replenish STRICTLY within user's selected languages, moods, era & artists
      if (!upcomingTrack) {
        const refill = generateCuratedSet(
          state.catalog,
          {
            languages: state.languages,
            moods: state.moods,
            era: state.era,
            artists: state.artists,
            energyCurve: state.energyCurve,
            hookIntensity: state.hookIntensity,
          },
          state.energyCurve,
          state.hookIntensity,
          15
        ).filter((t) => t.id !== incomingDeck.track?.id);

        upcomingTrack = refill[0] ?? incomingDeck.track;
        nextQueue = refill.slice(1).map((t, idx) => ({
          ...t,
          queueItemId: `qi-refill-${t.id}-${Date.now()}-${idx}`,
          upvotes: 0,
          downvotes: 0,
          score: 0,
        }));
      }

      const preCuedOutgoing = makeDeckForTrack(
        outgoingId,
        upcomingTrack,
        state.hookIntensity,
        0,
        false
      );

      const finalizedIncoming: DeckState = {
        ...incomingDeck,
        volume: 100,
        isPlaying: true,
      };

      return {
        activeDeck: incomingId,
        isCrossfading: false,
        crossfadeProgress: 0,
        history: nextHistory,
        queue: nextQueue,
        deckA: incomingId === "A" ? finalizedIncoming : preCuedOutgoing,
        deckB: incomingId === "B" ? finalizedIncoming : preCuedOutgoing,
      };
    }),

  setQueue: (queue) =>
    set((state) => {
      const standbyId: DeckId = state.activeDeck === "A" ? "B" : "A";
      const standbyDeck = standbyId === "A" ? state.deckA : state.deckB;
      if (!state.isCrossfading && queue.length > 0 && !standbyDeck.isPlaying) {
        const topItem = queue[0];
        if (standbyDeck.track?.id !== topItem.id) {
          const updatedStandby = makeDeckForTrack(
            standbyId,
            topItem,
            state.hookIntensity,
            0,
            false
          );
          return {
            queue: queue.slice(1),
            ...(standbyId === "A"
              ? { deckA: updatedStandby }
              : { deckB: updatedStandby }),
          };
        }
      }
      return { queue };
    }),

  addLocalTracksToQueue: (tracks) =>
    set((state) => {
      const newItems: QueueTrack[] = tracks.map((t, idx) => ({
        ...t,
        queueItemId: `qi-local-${t.id}-${Date.now()}-${idx}`,
        upvotes: 1,
        downvotes: 0,
        score: 1,
        suggestedBy: "Local Deck Drop",
      }));
      return {
        queue: [...newItems, ...state.queue],
        audioMode: "webaudio",
      };
    }),

  reorderQueue: (fromIndex, toIndex) =>
    set((state) => {
      const next = [...state.queue];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return state;
      next.splice(toIndex, 0, moved);
      return { queue: next };
    }),

  removeFromQueue: (queueItemId) =>
    set((state) => ({
      queue: state.queue.filter((q) => q.queueItemId !== queueItemId),
    })),

  updateRoomTelemetry: (patch) => set((state) => ({ ...state, ...patch })),

  setWakeLockStatus: (wakeLockActive, wakeLockSupported) =>
    set({ wakeLockActive, wakeLockSupported }),

  setOledDimMode: (oledDimMode) => set({ oledDimMode }),

  setUserSession: (userSession) => set({ userSession }),

  setStatusBanner: (statusBanner) => set({ statusBanner }),

  updateTrackInState: (updated) =>
    set((state) => ({
      catalog: state.catalog.map((t) => (t.id === updated.id ? updated : t)),
      deckA:
        state.deckA.track?.id === updated.id
          ? { ...state.deckA, track: updated }
          : state.deckA,
      deckB:
        state.deckB.track?.id === updated.id
          ? { ...state.deckB, track: updated }
          : state.deckB,
    })),
}));
