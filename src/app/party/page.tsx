"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Disc3,
  ListMusic,
  Moon,
  Pause,
  Play,
  QrCode,
  Radio,
  Shield,
  ShieldAlert,
  Shuffle,
  Sliders,
  Users,
  Zap,
} from "lucide-react";
import { useAumixStore } from "@/store/useAumixStore";
import { dualDeckEngine } from "@/lib/dual-deck-engine";
import { DeckCard } from "@/components/DeckCard";
import { QrInviteModal } from "@/components/QrInviteModal";
import { QueueDrawer } from "@/components/QueueDrawer";
import { OledDimOverlay } from "@/components/OledDimOverlay";
import { CrossfadeDuration } from "@/types/aumix";

function PartyConsoleInner() {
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
    energyCurve,
    hookIntensity,
    queue,
    roomCode,
    activeGuests,
    vetoCount,
    vetoThreshold,
    wakeLockActive,
    wakeLockSupported,
    oledDimMode,
    statusBanner,
    catalog,
    initPartySession,
    setCrossfadeSec,
    togglePlayFullSong,
    setQueue,
    updateRoomTelemetry,
    setWakeLockStatus,
    setOledDimMode,
    setStatusBanner,
  } = useAumixStore();

  const [qrOpen, setQrOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const wakeSentinelRef = useRef<WakeLockSentinel | null>(null);
  const initializedRef = useRef(false);

  const activeDeckState = activeDeck === "A" ? deckA : deckB;
  const standbyDeckState = activeDeck === "A" ? deckB : deckA;

  // Bootstrap session if user landed directly on /party without passing through Wizard
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const bootstrap = async () => {
      if (deckA.track && (!urlRoom || urlRoom.toUpperCase() === roomCode)) {
        // Ensure server room exists for this session
        await fetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vibe,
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
      if (document.visibilityState === "visible") {
        requestWakeLock();
      }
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

  // Periodic host heartbeat sync
  useEffect(() => {
    const id = setInterval(syncRoomState, 2000);
    return () => clearInterval(id);
  }, [syncRoomState]);

  // Subscribe to Room SSE for live guest votes, suggestions & >50% veto skips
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

        // Merge crowd-sorted queue when lengths or order differ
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

        // Trigger emergency crossfade if >50% of guests vetoed within 15s
        if (
          snapshot.emergencySkipToken > currentStore.lastEmergencySkipToken
        ) {
          updateRoomTelemetry({
            lastEmergencySkipToken: snapshot.emergencySkipToken,
          });
          setStatusBanner(
            "Crowd Veto Passed (>50%) — Triggering emergency crossfade!"
          );
          setTimeout(() => setStatusBanner(null), 3500);
          dualDeckEngine.triggerCrossfade(900, true);
        }
      } catch {
        // Ignore parse errors
      }
    });

    return () => {
      es.close();
    };
  }, [roomCode, setQueue, setStatusBanner, updateRoomTelemetry]);

  const remainingSec = activeDeckState.track
    ? Math.max(
        0,
        (activeDeckState.playFullSong
          ? activeDeckState.duration
          : activeDeckState.effectiveEndSec) - activeDeckState.currentTime
      )
    : 0;

  return (
    <div className="relative min-h-screen bg-[#09090B] pb-32">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-club-radial" />

      {/* Offscreen YouTube Dual-Deck Containers (200x200 ensures YT API playback & volume control) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 h-[220px] w-[440px] opacity-0"
      >
        <div id="yt-player-a" />
        <div id="yt-player-b" />
      </div>

      {/* Top DJ Console Bar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090B]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-zinc-400 transition hover:bg-white/[0.08] hover:text-white"
              title="Back to Vibe Launcher"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2">
              <Disc3 className="h-5 w-5 text-[#8B5CF6]" />
              <span className="font-extrabold tracking-tight text-white">
                AUMIX
              </span>
            </div>

            <span className="hidden items-center gap-1.5 rounded-full border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#C4B5FD] md:inline-flex">
              <Activity className="h-3 w-3" />
              {vibe.toUpperCase()} • {energyCurve.toUpperCase()}
            </span>
          </div>

          {/* Right Status & Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Engine Mode Toggle */}
            <div className="flex items-center rounded-xl border border-white/10 bg-[#121216] p-1 text-xs">
              <button
                onClick={() => dualDeckEngine.switchAudioMode("youtube")}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  audioMode === "youtube"
                    ? "bg-[#8B5CF6] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                YouTube Mix
              </button>
              <button
                onClick={() => dualDeckEngine.switchAudioMode("webaudio")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  audioMode === "webaudio"
                    ? "bg-[#06B6D4] text-zinc-950 font-semibold"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Sliders className="h-3 w-3" />
                Web Audio
              </button>
            </div>

            {/* Wake Lock Indicator */}
            <div
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] ${
                wakeLockActive
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  : "border-white/10 bg-white/[0.04] text-zinc-400"
              }`}
              title={
                wakeLockSupported
                  ? "Screen Wake Lock prevents sleep"
                  : "Wake Lock not supported on this browser"
              }
            >
              {wakeLockActive ? (
                <Shield className="h-3.5 w-3.5" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {wakeLockActive ? "WAKE LOCK" : "SLEEP GUARD"}
              </span>
            </div>

            {/* OLED Dim Mode */}
            <button
              onClick={() => setOledDimMode(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.1]"
              title="Pure #000000 OLED Battery Saver"
            >
              <Moon className="h-3.5 w-3.5 text-[#F59E0B]" />
              <span className="hidden sm:inline">OLED Dim</span>
            </button>

            {/* Room Code + QR Modal */}
            <button
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#06B6D4]/45 bg-[#06B6D4]/15 px-3.5 py-1.5 font-mono text-xs font-bold text-[#06B6D4] transition hover:bg-[#06B6D4]/25"
            >
              <QrCode className="h-3.5 w-3.5" />
              {roomCode}
              <span className="flex items-center gap-1 rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-white">
                <Users className="h-2.5 w-2.5" />
                {activeGuests}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Console Stage */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {/* Live Toast / Status Banner */}
        <AnimatePresence>
          {statusBanner && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-4 py-2.5 text-xs font-medium text-[#FDE68A]"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                {statusBanner}
              </div>
              <button
                onClick={() => setStatusBanner(null)}
                className="text-zinc-300 hover:text-white"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Crossfade Live Telemetry Strip */}
        <div className="glass-card mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isCrossfading
                  ? "animate-ping bg-[#06B6D4]"
                  : activeDeckState.isPlaying
                  ? "bg-emerald-400"
                  : "bg-zinc-500"
              }`}
            />
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white">
                {isCrossfading
                  ? `CROSSFADING DECK ${activeDeck} → DECK ${
                      activeDeck === "A" ? "B" : "A"
                    } (${Math.round(crossfadeProgress * 100)}%)`
                  : `DUAL-DECK AUTONOMOUS MIXER • ${
                      audioMode === "youtube"
                        ? "YOUTUBE IFRAME ENGINE"
                        : "WEB AUDIO LOGARITHMIC ENGINE"
                    }`}
              </p>
              <p className="text-[11px] text-zinc-400">
                {standbyDeckState.track
                  ? `Standby Deck ${standbyDeckState.deckId} pre-buffered: "${standbyDeckState.track.title}"`
                  : "Loading next track..."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {vetoCount > 0 && (
              <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-xs text-rose-300">
                Crowd Veto: {vetoCount}/{vetoThreshold}
              </span>
            )}
            <div className="hidden w-44 items-center gap-2 sm:flex">
              <span className="font-mono text-[11px] text-zinc-400">A</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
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
                  className="h-full bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] transition-[width] duration-75"
                />
              </div>
              <span className="font-mono text-[11px] text-zinc-400">B</span>
            </div>
          </div>
        </div>

        {/* Dual-Deck Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          <DeckCard
            deck={deckA}
            isActive={activeDeck === "A"}
            isCrossfading={isCrossfading}
            audioMode={audioMode}
            onSeek={(sec) => dualDeckEngine.seekDeck("A", sec)}
            onToggleFullSong={() => togglePlayFullSong("A")}
          />
          <DeckCard
            deck={deckB}
            isActive={activeDeck === "B"}
            isCrossfading={isCrossfading}
            audioMode={audioMode}
            onSeek={(sec) => dualDeckEngine.seekDeck("B", sec)}
            onToggleFullSong={() => togglePlayFullSong("B")}
          />
        </div>
      </main>

      {/* Bottom DJ Control Dock */}
      <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2">
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 px-4 py-3 shadow-[0_12px_48px_rgba(0,0,0,0.75)]">
          {/* Transport */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => dualDeckEngine.togglePlayPause()}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-zinc-950 shadow-lg transition hover:scale-105 active:scale-95"
              aria-label={activeDeckState.isPlaying ? "Pause" : "Play"}
            >
              {activeDeckState.isPlaying ? (
                <Pause className="h-5 w-5 fill-current" />
              ) : (
                <Play className="h-5 w-5 fill-current" />
              )}
            </button>

            <button
              onClick={() => dualDeckEngine.triggerCrossfade(undefined, true)}
              disabled={isCrossfading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_24px_rgba(139,92,246,0.45)] transition hover:opacity-95 disabled:opacity-50 sm:text-sm"
            >
              <Zap className="h-4 w-4" />
              {isCrossfading ? "Mixing..." : "Mix Now"}
            </button>

            <button
              onClick={() => togglePlayFullSong()}
              className={`hidden items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition sm:inline-flex ${
                activeDeckState.playFullSong
                  ? "border-[#06B6D4]/50 bg-[#06B6D4]/20 text-[#06B6D4]"
                  : "border-white/10 bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]"
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {activeDeckState.playFullSong ? "Full Song ON" : "Play Full Song"}
            </button>
          </div>

          {/* Crossfade Duration + Queue Drawer */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1 font-mono text-xs">
              <span className="hidden px-2 text-[10px] text-zinc-500 md:inline">
                FADE
              </span>
              {([3, 5, 8] as CrossfadeDuration[]).map((sec) => (
                <button
                  key={sec}
                  onClick={() => setCrossfadeSec(sec)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    crossfadeSec === sec
                      ? "bg-[#8B5CF6] font-bold text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>

            <button
              onClick={() => setQueueOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.12]"
            >
              <ListMusic className="h-4 w-4 text-[#06B6D4]" />
              <span>Queue</span>
              <span className="rounded-md bg-[#8B5CF6]/30 px-1.5 py-0.5 font-mono text-[11px] text-[#E9D5FF]">
                {queue.length}
              </span>
            </button>
          </div>
        </div>
      </div>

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

      <OledDimOverlay
        open={oledDimMode}
        onUnlock={() => setOledDimMode(false)}
        onSkipNext={() => dualDeckEngine.triggerCrossfade(1200, true)}
        trackTitle={activeDeckState.track?.title ?? "AUMIX"}
        trackArtist={activeDeckState.track?.artist ?? ""}
        remainingSec={remainingSec}
      />
    </div>
  );
}

export default function PartyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#09090B] font-mono text-sm text-zinc-400">
          <Shuffle className="mr-2 h-4 w-4 animate-spin text-[#8B5CF6]" />
          Booting AUMIX Dual-Deck Console...
        </div>
      }
    >
      <PartyConsoleInner />
    </Suspense>
  );
}
