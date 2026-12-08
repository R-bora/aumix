"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ListMusic,
  Moon,
  Pause,
  Play,
  Plus,
  QrCode,
  Shield,
  Shuffle,
  Sliders,
  Users,
  X,
} from "lucide-react";
import { useAumixStore } from "@/store/useAumixStore";
import { dualDeckEngine } from "@/lib/dual-deck-engine";
import { formatTime } from "@/lib/set-generator";
import { InteractiveWaveform } from "@/components/InteractiveWaveform";
import { QrInviteModal } from "@/components/QrInviteModal";
import { QueueDrawer } from "@/components/QueueDrawer";
import { OledDimOverlay } from "@/components/OledDimOverlay";
import { PlayNextModal } from "@/components/PlayNextModal";
import { ChangeVibeModal } from "@/components/ChangeVibeModal";
import { CrossfadeDuration } from "@/types/aumix";

function PartyConsoleInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlRoom = searchParams.get("room");

  const {
    deckA,
    deckB,
    activeDeck,
    audioMode,
    crossfadeSec,
    isCrossfading,
    crossfadeProgress,
    vibe,
    languages,
    moods,
    era,
    artists,
    energyCurve,
    hookIntensity,
    queue,
    roomCode,
    activeGuests,
    vetoCount,
    vetoThreshold,
    wakeLockActive,
    oledDimMode,
    statusBanner,
    catalog,
    initPartySession,
    setCrossfadeSec,
    togglePlayFullSong,
    updateHookWindow,
    replaceStandbyTrack,
    reshuffleQueue,
    setQueue,
    updateRoomTelemetry,
    setWakeLockStatus,
    setOledDimMode,
    setStatusBanner,
  } = useAumixStore();

  const [qrOpen, setQrOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [playNextOpen, setPlayNextOpen] = useState(false);
  const [changeVibeOpen, setChangeVibeOpen] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  const wakeSentinelRef = useRef<WakeLockSentinel | null>(null);
  const initializedRef = useRef(false);

  const activeDeckState = activeDeck === "A" ? deckA : deckB;
  const standbyDeckState = activeDeck === "A" ? deckB : deckA;

  // Bootstrap session if user landed directly on /party
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const bootstrap = async () => {
      if (deckA.track && (!urlRoom || urlRoom.toUpperCase() === roomCode)) {
        await fetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vibe,
            languages,
            moods,
            era,
            artists,
            energyCurve,
            hookIntensity,
            crossfadeSec,
            activeTrack: activeDeckState.track,
            isPlaying: activeDeckState.isPlaying,
            queue,
          }),
        }).catch(() => {});
        return;
      }

      if (urlRoom) {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(urlRoom.toUpperCase())}`
        );
        if (res.ok) {
          const data = await res.json();
          initPartySession({
            vibe: data.room.vibe,
            languages: data.room.languages,
            moods: data.room.moods,
            era: data.room.era,
            artists: data.room.artists,
            energyCurve: data.room.energyCurve,
            hookIntensity: data.room.hookIntensity,
            roomCode: data.room.code,
            tracks: catalog,
            queue: data.room.queue,
            autoPlay: true,
          });
          return;
        }
      }

      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vibe: "bollywood-punjabi",
          energyCurve: "warmup-peak",
          hookIntensity: "fast-45",
          preferredCode: urlRoom ?? undefined,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        initPartySession({
          vibe: data.room.vibe,
          energyCurve: data.room.energyCurve,
          hookIntensity: data.room.hookIntensity,
          roomCode: data.room.code,
          tracks: catalog,
          queue: data.room.queue,
          autoPlay: true,
        });
      }
    };

    bootstrap();
  }, [
    urlRoom,
    deckA.track,
    roomCode,
    vibe,
    languages,
    moods,
    era,
    artists,
    energyCurve,
    hookIntensity,
    crossfadeSec,
    activeDeckState.track,
    activeDeckState.isPlaying,
    queue,
    catalog,
    initPartySession,
  ]);

  // Mount hidden Dual-Deck YouTube IFrame Players
  useEffect(() => {
    dualDeckEngine.mountYouTubeDecks("yt-player-a", "yt-player-b");
  }, []);

  // Spacebar toggles Play / Pause like naux.party
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA"].includes(target.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        dualDeckEngine.togglePlayPause();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Screen Wake Lock API integration + visibility re-acquisition
  useEffect(() => {
    const supported =
      typeof navigator !== "undefined" && "wakeLock" in navigator;
    if (!supported) {
      setWakeLockStatus(false, false);
      return;
    }

    const requestWakeLock = async () => {
      try {
        if (wakeSentinelRef.current && !wakeSentinelRef.current.released) {
          setWakeLockStatus(true, true);
          return;
        }
        const sentinel = await navigator.wakeLock.request("screen");
        wakeSentinelRef.current = sentinel;
        setWakeLockStatus(true, true);
        sentinel.addEventListener("release", () => {
          setWakeLockStatus(false, true);
        });
      } catch {
        setWakeLockStatus(false, true);
      }
    };

    requestWakeLock();
    const handleVisibility = () => {
      if (document.visibilityState === "visible") requestWakeLock();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      wakeSentinelRef.current?.release().catch(() => {});
    };
  }, [setWakeLockStatus]);

  // Sync host playback state to room server
  const syncRoomState = useCallback(async () => {
    const s = useAumixStore.getState();
    const active = s.activeDeck === "A" ? s.deckA : s.deckB;
    if (!s.roomCode || !active.track) return;

    const endTarget = active.playFullSong
      ? active.duration
      : active.effectiveEndSec;
    const hookRemainingSec = Math.max(
      0,
      Math.round(endTarget - active.currentTime)
    );

    await fetch(`/api/rooms/${encodeURIComponent(s.roomCode)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        activeTrack: active.track,
        hookRemainingSec,
        isPlaying: active.isPlaying,
        crossfadeSec: s.crossfadeSec,
        queue: s.queue,
        vibe: s.vibe,
        energyCurve: s.energyCurve,
        hookIntensity: s.hookIntensity,
      }),
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const id = setInterval(syncRoomState, 2000);
    return () => clearInterval(id);
  }, [syncRoomState]);

  // Subscribe to Room SSE for live crowd votes, suggestions & >50% veto skips
  useEffect(() => {
    if (!roomCode) return;
    const es = new EventSource(
      `/api/rooms/${encodeURIComponent(roomCode)}/events`
    );

    es.addEventListener("room", (evt) => {
      try {
        const snapshot = JSON.parse((evt as MessageEvent).data);
        const currentStore = useAumixStore.getState();

        updateRoomTelemetry({
          activeGuests: snapshot.activeGuests,
          vetoCount: snapshot.vetoCount,
          vetoThreshold: snapshot.vetoThreshold,
          vetoWindowExpiresAt: snapshot.vetoWindowExpiresAt,
        });

        if (Array.isArray(snapshot.queue)) {
          const sameIds =
            snapshot.queue.length === currentStore.queue.length &&
            snapshot.queue.every(
              (item: { queueItemId: string; score: number }, i: number) =>
                item.queueItemId === currentStore.queue[i]?.queueItemId &&
                item.score === currentStore.queue[i]?.score
            );
          if (!sameIds && snapshot.queue.length > 0) {
            setQueue(snapshot.queue);
          }
        }

        if (
          snapshot.emergencySkipToken > currentStore.lastEmergencySkipToken
        ) {
          updateRoomTelemetry({
            lastEmergencySkipToken: snapshot.emergencySkipToken,
          });
          setStatusBanner("CROWD VETO PASSED (>50%) — CROSSFADING NOW");
          setTimeout(() => setStatusBanner(null), 3500);
          dualDeckEngine.triggerCrossfade(900, true);
        }
      } catch {
        // Ignore parse errors
      }
    });

    return () => es.close();
  }, [roomCode, setQueue, setStatusBanner, updateRoomTelemetry]);

  const handleExitClick = () => {
    if (!confirmExit) {
      setConfirmExit(true);
      setTimeout(() => setConfirmExit(false), 3000);
      return;
    }
    dualDeckEngine.pauseDeck("A");
    dualDeckEngine.pauseDeck("B");
    router.push("/");
  };

  const remainingSec = activeDeckState.track
    ? Math.max(
        0,
        (activeDeckState.playFullSong
          ? activeDeckState.duration
          : activeDeckState.effectiveEndSec) - activeDeckState.currentTime
      )
    : 0;

  const agentMessage = statusBanner
    ? statusBanner
    : isCrossfading
    ? `CROSSFADING DECK ${activeDeck} → DECK ${
        activeDeck === "A" ? "B" : "A"
      } (${Math.round(crossfadeProgress * 100)}%)`
    : activeDeckState.playFullSong
    ? `THIS ONE PLAYS IN FULL · ${
        standbyDeckState.track
          ? `NEXT: ${standbyDeckState.track.title.toUpperCase()}`
          : "AUTONOMOUS MODE"
      }`
    : `CUTTING AT ${formatTime(activeDeckState.effectiveEndSec)} · ${
        standbyDeckState.track
          ? `BRINGING IN ${standbyDeckState.track.title.toUpperCase()} (${
              standbyDeckState.track.bpm
            } BPM)`
          : "QUEUING NEXT"
      }`;

  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-[#080808] px-[4vw] py-[2.2vh]">
      {/* Ambient Radial Lime Glow Behind Live Deck */}
      <div className="pointer-events-none fixed -left-[20vw] top-[10vh] h-[90vh] w-[90vw] animate-pulse-glow rounded-full bg-[radial-gradient(closest-side,rgba(200,255,0,0.14),transparent)]" />

      {/* Offscreen YouTube Dual-Deck Containers */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 h-[220px] w-[440px] opacity-0"
      >
        <div id="yt-player-a" />
        <div id="yt-player-b" />
      </div>

      {/* BAND 1 — TOP HEADER BAR */}
      <header className="relative z-30 flex shrink-0 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-display text-3xl uppercase tracking-tight text-[#C8FF00] md:text-4xl">
            AUMIX
          </span>

          {/* Vibe Summary Pill -> Opens Change Vibe Modal */}
          <button
            onClick={() => setChangeVibeOpen(true)}
            className="hidden items-center gap-2 rounded-full border-2 border-white/20 bg-white/[0.03] px-3.5 py-1 text-xs font-semibold uppercase tracking-wide text-white/75 transition hover:border-white/50 lg:inline-flex"
          >
            <span className="max-w-[300px] truncate">
              {languages.join("+")} · {moods.join("+")} · {era}
              {artists.length > 0 ? ` · ${artists.join(", ")}` : ""}
            </span>
            <span className="font-display text-xs text-[#C8FF00]">CHANGE</span>
          </button>
        </div>

        {/* Right Controls */}
        <div className="ml-auto flex items-center gap-2">
          {/* QR Room Pill */}
          <button
            onClick={() => setQrOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#C8FF00]/60 bg-[#C8FF00]/10 px-3 py-1.5 font-mono text-xs font-bold text-[#C8FF00] transition hover:bg-[#C8FF00]/20"
            title="Show Crowd QR Code"
          >
            <QrCode className="h-3.5 w-3.5" />
            <span>{roomCode}</span>
            <span className="hidden items-center gap-1 text-white/80 sm:inline-flex">
              · <Users className="h-3 w-3" /> {activeGuests}
            </span>
          </button>

          {/* Engine Mode Pill */}
          <button
            onClick={() =>
              dualDeckEngine.switchAudioMode(
                audioMode === "youtube" ? "webaudio" : "youtube"
              )
            }
            className={`hidden items-center gap-1 rounded-full border-2 px-3 py-1.5 font-mono text-xs font-bold transition sm:inline-flex ${
              audioMode === "webaudio"
                ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                : "border-white/25 text-white/75 hover:border-white/50"
            }`}
            title="Switch between YouTube Dual-Deck and Web Audio GainNode Engine"
          >
            <Sliders className="h-3.5 w-3.5" />
            {audioMode === "webaudio" ? "WEB AUDIO" : "YT MIX"}
          </button>

          {/* Wake Lock & OLED Dim */}
          <button
            onClick={() => setOledDimMode(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/25 text-white/80 transition hover:border-[#C8FF00] hover:text-[#C8FF00]"
            title={
              wakeLockActive
                ? "Wake Lock Active · Tap for #000000 OLED Dim Mode"
                : "OLED Battery Saver Mode"
            }
          >
            {wakeLockActive ? (
              <Moon className="h-4 w-4 text-[#C8FF00]" />
            ) : (
              <Shield className="h-4 w-4" />
            )}
          </button>

          {/* Pause / Elapsed Timer Pill */}
          <button
            onClick={() => dualDeckEngine.togglePlayPause()}
            aria-label="Pause (space)"
            className="inline-flex h-10 items-center gap-2 rounded-full border-2 border-white/30 px-4 font-mono text-xs font-bold tabular-nums text-white transition hover:border-white md:h-12 md:text-sm"
          >
            {activeDeckState.isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current text-[#C8FF00]" />
            )}
            <span>
              {formatTime(activeDeckState.currentTime)} /{" "}
              {formatTime(activeDeckState.duration)}
            </span>
          </button>

          {/* Two-Tap Safe Exit */}
          <button
            onClick={handleExitClick}
            aria-label="Exit party"
            className={`flex h-10 items-center justify-center rounded-full border-2 transition md:h-12 ${
              confirmExit
                ? "border-[#C8FF00] bg-[#C8FF00] px-4 font-display text-sm uppercase tracking-wider text-[#080808]"
                : "w-10 border-white/30 text-white/80 hover:border-white md:w-12"
            }`}
          >
            {confirmExit ? "END PARTY? TAP AGAIN" : <X className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Vibe Pill Row */}
      <div className="mt-1.5 flex shrink-0 items-center justify-between gap-2 lg:hidden">
        <button
          onClick={() => setChangeVibeOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1 text-[11px] font-semibold uppercase text-white/75"
        >
          <span className="truncate">{vibe.replace("-", " ")}</span>
          <span className="font-display text-[#C8FF00]">CHANGE</span>
        </button>
        {vetoCount > 0 && (
          <span className="font-mono text-[11px] text-rose-400">
            VETO {vetoCount}/{vetoThreshold}
          </span>
        )}
      </div>

      {/* BAND 2 — DUAL-DECK STAGE */}
      <section className="relative z-10 flex min-h-0 flex-1 flex-col gap-6 pt-[2vh] md:flex-row">
        {/* LEFT COLUMN: LIVE HERO DECK */}
        <div className="flex min-h-0 w-full flex-1 flex-col justify-between md:w-[60%]">
          <div className="min-h-0">
            <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
              <span className="font-display text-lg uppercase tracking-wider text-white/50 md:text-xl">
                DECK {activeDeck}
              </span>
              <span className="inline-flex items-center gap-1.5 font-display text-lg uppercase tracking-wider text-[#C8FF00] md:text-xl">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#C8FF00]" />
                LIVE
              </span>
              {activeDeckState.playFullSong && (
                <span className="font-display text-lg uppercase tracking-wider text-white/80 md:text-xl">
                  · FULL
                </span>
              )}
              {activeDeckState.track && (
                <span className="ml-auto rounded-full border border-white/15 px-2.5 py-0.5 font-mono text-xs text-white/70">
                  {activeDeckState.track.bpm} BPM
                </span>
              )}
            </div>

            {activeDeckState.track ? (
              <>
                <h1 className="line-clamp-2 font-display text-[clamp(44px,min(7.8vw,13vh),150px)] uppercase leading-[0.88] tracking-[-0.01em] text-white">
                  {activeDeckState.track.title}
                </h1>
                <p className="mt-2 truncate text-lg font-semibold text-white/75 md:text-2xl">
                  {activeDeckState.track.artist}
                </p>
              </>
            ) : (
              <h1 className="font-display text-5xl uppercase text-white/40">
                LOADING DECK...
              </h1>
            )}
          </div>

          {/* Interactive Draggable IN/OUT Waveform */}
          {activeDeckState.track && (
            <div className="pt-3">
              <InteractiveWaveform
                trackId={activeDeckState.track.id}
                currentTime={activeDeckState.currentTime}
                duration={activeDeckState.duration}
                inSec={activeDeckState.effectiveStartSec}
                outSec={activeDeckState.effectiveEndSec}
                bpm={activeDeckState.track.bpm}
                isPlaying={activeDeckState.isPlaying}
                playFullSong={activeDeckState.playFullSong}
                onSeek={(sec) => dualDeckEngine.seekDeck(activeDeck, sec)}
                onChangeMarkers={(nextIn, nextOut) =>
                  updateHookWindow(activeDeck, nextIn, nextOut)
                }
              />
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: CUEING STANDBY DECK + MINI TELEMETRY (DESKTOP) */}
        <div className="hidden min-h-0 flex-col justify-between border-l border-white/15 pl-6 md:flex md:w-[38%]">
          <div className="opacity-65 transition hover:opacity-100">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-display text-base uppercase tracking-wider text-white/55">
                DECK {standbyDeckState.deckId} ○ CUEING
              </span>
              {standbyDeckState.track && (
                <span className="font-mono text-xs text-[#C8FF00]">
                  IN @ {formatTime(standbyDeckState.effectiveStartSec)}
                </span>
              )}
            </div>

            {standbyDeckState.track ? (
              <>
                <h2 className="line-clamp-2 font-display text-3xl uppercase leading-[0.94] text-white lg:text-4xl">
                  {standbyDeckState.track.title}
                </h2>
                <p className="mt-1 truncate text-sm font-medium text-white/60">
                  {standbyDeckState.track.artist} · {standbyDeckState.track.bpm}{" "}
                  BPM
                </p>
              </>
            ) : (
              <p className="text-sm text-white/40">Cueing next track...</p>
            )}

            {/* Dual-Deck Volume & Crossfade Duration Strip */}
            <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex items-center justify-between font-mono text-[11px] text-white/70">
                <span>DECK A: {deckA.volume}%</span>
                <span>DECK B: {deckB.volume}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{
                    width: `${
                      activeDeck === "A"
                        ? isCrossfading
                          ? crossfadeProgress * 100
                          : 0
                        : isCrossfading
                        ? (1 - crossfadeProgress) * 100
                        : 100
                    }%`,
                  }}
                  className="h-full bg-[#C8FF00] transition-[width] duration-75"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[10px] uppercase text-white/45">
                  Crossfade
                </span>
                <div className="flex gap-1 font-mono text-[11px]">
                  {([3, 5, 8] as CrossfadeDuration[]).map((sec) => (
                    <button
                      key={sec}
                      onClick={() => setCrossfadeSec(sec)}
                      className={`rounded-md px-2 py-0.5 transition ${
                        crossfadeSec === sec
                          ? "bg-[#C8FF00] font-bold text-[#080808]"
                          : "bg-white/10 text-white/70 hover:text-white"
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Compact Next-3 Queue Peek (No Scroll) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-wider text-white/45">
                Up Next ({queue.length})
              </span>
              {vetoCount > 0 && (
                <span className="font-mono text-[11px] text-rose-400">
                  Crowd Veto {vetoCount}/{vetoThreshold}
                </span>
              )}
            </div>
            {queue.slice(0, 3).map((item, idx) => (
              <div
                key={item.queueItemId}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-1.5 text-xs"
              >
                <span className="truncate font-medium text-white/80">
                  {idx + 1}. {item.title}
                </span>
                <span className="shrink-0 font-mono text-[11px] text-[#C8FF00]">
                  {item.score > 0 ? `+${item.score}▲` : `${item.bpm} BPM`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BAND 3 — AGENT TICKER & NEXT-TRACK BAR */}
      <section className="relative z-20 my-[1.8vh] flex shrink-0 items-center gap-3 border-y-2 border-white/15 py-[1.2vh]">
        <span className="shrink-0 font-display text-base uppercase tracking-wider text-[#C8FF00] md:text-lg">
          AGENT
        </span>

        <div className="min-w-0 flex-1 overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={agentMessage}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
              className="truncate font-display text-sm uppercase tracking-wide text-white/85 md:text-base"
            >
              {agentMessage}
            </motion.p>
          </AnimatePresence>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => {
              replaceStandbyTrack();
              setTimeout(syncRoomState, 50);
            }}
            className="inline-flex items-center gap-1 rounded-full border-2 border-white/25 px-2.5 py-1 font-display text-xs uppercase tracking-wider text-white/80 transition hover:border-white md:px-3"
            title="Remove cued track"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Remove Next</span>
          </button>

          <button
            onClick={() => setPlayNextOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border-2 border-[#C8FF00] px-2.5 py-1 font-display text-xs uppercase tracking-wider text-[#C8FF00] transition hover:bg-[#C8FF00] hover:text-[#080808] md:px-3"
            title="Search & cue track next"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Play Next</span>
          </button>

          <button
            onClick={() => {
              reshuffleQueue();
              setStatusBanner("SET RESHUFFLED WITHIN ACTIVE FILTERS");
              setTimeout(() => setStatusBanner(null), 2500);
              setTimeout(syncRoomState, 60);
            }}
            className="inline-flex items-center gap-1 rounded-full border-2 border-white/25 px-2.5 py-1 font-display text-xs uppercase tracking-wider text-white/80 transition hover:border-[#C8FF00] hover:text-[#C8FF00] md:px-3"
            title="Shuffle upcoming tracks within current Language/Mood/Era"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Shuffle</span>
          </button>

          <button
            onClick={() => setQueueOpen(true)}
            className="inline-flex items-center gap-1 rounded-full border-2 border-white/25 px-2.5 py-1 font-display text-xs uppercase tracking-wider text-white/80 transition hover:border-white md:px-3"
            title="Open live queue & local file drop"
          >
            <ListMusic className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Queue ({queue.length})</span>
          </button>
        </div>
      </section>

      {/* BAND 4 — OVERSIZED ACTION BUTTONS */}
      <footer className="relative z-20 flex shrink-0 gap-[2vw]">
        <button
          onClick={() => dualDeckEngine.triggerCrossfade(undefined, true)}
          disabled={isCrossfading}
          className="h-[clamp(66px,11.5vh,130px)] flex-1 rounded-[22px] bg-[#C8FF00] font-display text-3xl uppercase tracking-wide text-[#080808] transition active:scale-[0.97] disabled:opacity-60 md:rounded-[28px] md:text-5xl"
        >
          {isCrossfading ? "MIXING..." : "SKIP"}
        </button>

        <button
          onClick={() => togglePlayFullSong()}
          className={`h-[clamp(66px,11.5vh,130px)] flex-1 rounded-[22px] border-4 font-display text-3xl uppercase tracking-wide transition active:scale-[0.97] md:rounded-[28px] md:text-5xl ${
            activeDeckState.playFullSong
              ? "border-[#C8FF00] text-[#C8FF00]"
              : "border-white/80 text-white hover:border-white"
          }`}
        >
          {activeDeckState.playFullSong ? "PLAYING FULL" : "PLAY FULL"}
        </button>
      </footer>

      {/* Modals & Overlays */}
      <QrInviteModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        roomCode={roomCode}
        activeGuests={activeGuests}
      />

      <QueueDrawer
        open={queueOpen}
        onClose={() => setQueueOpen(false)}
        onSyncQueueToRoom={syncRoomState}
      />

      <PlayNextModal
        open={playNextOpen}
        onClose={() => setPlayNextOpen(false)}
        onAfterCue={syncRoomState}
      />

      <ChangeVibeModal
        open={changeVibeOpen}
        onClose={() => setChangeVibeOpen(false)}
        onApplied={syncRoomState}
      />

      <OledDimOverlay
        open={oledDimMode}
        onUnlock={() => setOledDimMode(false)}
        onSkipNext={() => dualDeckEngine.triggerCrossfade(1200, true)}
        trackTitle={activeDeckState.track?.title ?? "AUMIX"}
        trackArtist={activeDeckState.track?.artist ?? ""}
        remainingSec={remainingSec}
      />
    </main>
  );
}

export default function PartyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-[#080808] font-display text-3xl uppercase tracking-wider text-[#C8FF00]">
          BOOTING AUMIX...
        </div>
      }
    >
      <PartyConsoleInner />
    </Suspense>
  );
}
