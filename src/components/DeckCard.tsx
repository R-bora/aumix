"use client";

import { motion } from "framer-motion";
import {
  Disc3,
  Flame,
  Music2,
  Radio,
  Sliders,
  Volume2,
} from "lucide-react";
import { AudioEngineMode, DeckState } from "@/types/aumix";
import { AudioVisualizer } from "@/components/AudioVisualizer";
import { HookTimeline } from "@/components/HookTimeline";
import { formatTime } from "@/lib/set-generator";
import { dualDeckEngine } from "@/lib/dual-deck-engine";

interface DeckCardProps {
  deck: DeckState;
  isActive: boolean;
  isCrossfading: boolean;
  audioMode: AudioEngineMode;
  onSeek: (sec: number) => void;
  onToggleFullSong: () => void;
}

export function DeckCard({
  deck,
  isActive,
  isCrossfading,
  audioMode,
  onSeek,
  onToggleFullSong,
}: DeckCardProps) {
  const track = deck.track;
  const inDropZone =
    track !== null &&
    deck.currentTime >= track.hookStartSec &&
    deck.currentTime <= track.hookEndSec;

  const remainingToMix = track
    ? Math.max(
        0,
        (deck.playFullSong ? deck.duration : deck.effectiveEndSec) -
          deck.currentTime
      )
    : 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`glass-card relative overflow-hidden rounded-2xl p-5 transition-all ${
        isActive
          ? "border-[#8B5CF6]/45 glow-violet"
          : "border-white/[0.08] opacity-90"
      }`}
    >
      {/* Top Deck Header */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 font-mono text-xs font-bold tracking-wider ${
              isActive
                ? "bg-[#8B5CF6]/20 text-[#8B5CF6] ring-1 ring-[#8B5CF6]/50"
                : "bg-[#06B6D4]/15 text-[#06B6D4] ring-1 ring-[#06B6D4]/35"
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            DECK {deck.deckId} {isActive ? "• ON AIR" : "• UP NEXT"}
          </span>

          {inDropZone && isActive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#F59E0B] ring-1 ring-[#F59E0B]/40">
              <Flame className="h-3 w-3" />
              HOOK LIVE
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="rounded-md bg-white/[0.05] px-2 py-1 text-zinc-300">
            {track ? `${track.bpm} BPM` : "-- BPM"}
          </span>
          <span className="flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-zinc-300">
            <Volume2 className="h-3.5 w-3.5 text-[#06B6D4]" />
            {deck.volume}%
          </span>
        </div>
      </div>

      {/* Track Artwork + Metadata */}
      {track ? (
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-900">
            {track.localObjectUrl ? (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#8B5CF6]/30 to-[#06B6D4]/30">
                <Music2 className="h-8 w-8 text-white" />
              </div>
            ) : (
              <img
                src={`https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`}
                alt={track.title}
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  deck.isPlaying ? "scale-105" : "scale-100"
                }`}
              />
            )}
            <div
              className={`absolute inset-0 flex items-center justify-center bg-black/25 ${
                deck.isPlaying ? "animate-spin" : ""
              }`}
              style={{ animationDuration: "6s" }}
            >
              <Disc3 className="h-7 w-7 text-white/75" />
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate text-lg font-bold text-white sm:text-xl">
                {track.title}
              </h3>
              {isActive && (
                <button
                  onClick={onToggleFullSong}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                    deck.playFullSong
                      ? "bg-[#06B6D4]/20 text-[#06B6D4] ring-1 ring-[#06B6D4]/50"
                      : "bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]"
                  }`}
                >
                  {deck.playFullSong ? "Full Song: ON" : "Play Full Song"}
                </button>
              )}
            </div>
            <p className="truncate text-sm text-zinc-400">{track.artist}</p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-full bg-[#8B5CF6]/15 px-2.5 py-0.5 font-mono text-[#C4B5FD]">
                Energy {track.energy}%
              </span>
              {isActive ? (
                <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 font-mono text-zinc-300">
                  Next mix in {formatTime(remainingToMix)}
                </span>
              ) : (
                <span className="rounded-full bg-[#06B6D4]/15 px-2.5 py-0.5 font-mono text-[#06B6D4]">
                  Cued @ {formatTime(deck.effectiveStartSec)}
                </span>
              )}
              {track.localObjectUrl && (
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-emerald-300">
                  LOCAL FILE
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="mb-5 flex h-20 items-center justify-center rounded-xl border border-dashed border-white/10 text-sm text-zinc-500">
          Standby deck awaiting next track
        </div>
      )}

      {/* Audio-Reactive Spectrum Visualizer */}
      <div className="mb-4 rounded-xl border border-white/[0.06] bg-black/30 px-3 py-2">
        <AudioVisualizer
          isPlaying={deck.isPlaying}
          bpm={track?.bpm ?? 124}
          isHookActive={inDropZone}
          isCrossfading={isCrossfading}
          barCount={isActive ? 40 : 28}
          height={isActive ? 54 : 36}
        />
      </div>

      {/* Hook Timeline Scrubber (Active Deck) */}
      {track && isActive && (
        <HookTimeline
          currentTime={deck.currentTime}
          duration={deck.duration}
          hookStartSec={track.hookStartSec}
          hookEndSec={track.hookEndSec}
          playFullSong={deck.playFullSong}
          onSeek={onSeek}
        />
      )}

      {/* Standby Preview Bar */}
      {track && !isActive && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Pre-buffered at chorus/drop</span>
            <span className="font-mono text-[#06B6D4]">
              {formatTime(deck.effectiveStartSec)} →{" "}
              {formatTime(deck.effectiveEndSec)}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
            <div
              style={{ width: `${deck.volume}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#06B6D4] to-[#8B5CF6] transition-[width] duration-75"
            />
          </div>
        </div>
      )}

      {/* Web Audio Native EQ Filters when in Web Audio / Local Mode */}
      {audioMode === "webaudio" && track && (
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span className="flex items-center justify-between font-mono">
              <span className="flex items-center gap-1">
                <Sliders className="h-3 w-3 text-[#8B5CF6]" /> LOW EQ
              </span>
              <span>
                {deck.eqLowGain > 0 ? `+${deck.eqLowGain}` : deck.eqLowGain} dB
              </span>
            </span>
            <input
              type="range"
              min={-12}
              max={6}
              step={1}
              value={deck.eqLowGain}
              onChange={(e) =>
                dualDeckEngine.setDeckEq(
                  deck.deckId,
                  "low",
                  Number(e.target.value)
                )
              }
              className="w-full accent-[#8B5CF6]"
            />
          </label>
          <label className="space-y-1 text-[11px] text-zinc-400">
            <span className="flex items-center justify-between font-mono">
              <span className="flex items-center gap-1">
                <Sliders className="h-3 w-3 text-[#06B6D4]" /> HIGH EQ
              </span>
              <span>
                {deck.eqHighGain > 0 ? `+${deck.eqHighGain}` : deck.eqHighGain} dB
              </span>
            </span>
            <input
              type="range"
              min={-12}
              max={6}
              step={1}
              value={deck.eqHighGain}
              onChange={(e) =>
                dualDeckEngine.setDeckEq(
                  deck.deckId,
                  "high",
                  Number(e.target.value)
                )
              }
              className="w-full accent-[#06B6D4]"
            />
          </label>
        </div>
      )}
    </motion.div>
  );
}
