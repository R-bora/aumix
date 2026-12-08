"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatTime } from "@/lib/set-generator";
import { dualDeckEngine } from "@/lib/dual-deck-engine";

interface InteractiveWaveformProps {
  trackId: string;
  currentTime: number;
  duration: number;
  inSec: number;
  outSec: number;
  bpm: number;
  isPlaying: boolean;
  playFullSong: boolean;
  onSeek: (sec: number) => void;
  onChangeMarkers: (nextIn: number, nextOut: number) => void;
}

const BAR_COUNT = 80;

export function InteractiveWaveform({
  trackId,
  currentTime,
  duration,
  inSec,
  outSec,
  bpm,
  isPlaying,
  playFullSong,
  onSeek,
  onChangeMarkers,
}: InteractiveWaveformProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState<"in" | "out" | null>(null);
  const [pulsePhase, setPulsePhase] = useState(0);

  const safeDur = Math.max(duration, outSec + 5, 60);

  // Deterministic pseudo-waveform silhouette per track ID
  const barHeights = useMemo(() => {
    let seed = 0;
    for (let i = 0; i < trackId.length; i++) {
      seed = (seed * 31 + trackId.charCodeAt(i)) % 9973;
    }
    const heights: number[] = [];
    for (let i = 0; i < BAR_COUNT; i++) {
      const ratio = i / BAR_COUNT;
      const dropBoost =
        ratio >= inSec / safeDur && ratio <= outSec / safeDur ? 0.25 : 0;
      const wave =
        Math.abs(Math.sin(i * 0.43 + seed)) * 0.45 +
        Math.abs(Math.cos(i * 0.19 - seed * 0.5)) * 0.3;
      heights.push(Math.min(1, Math.max(0.18, wave + dropBoost)));
    }
    return heights;
  }, [trackId, inSec, outSec, safeDur]);

  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = (t: number) => {
      const beatSec = 60 / Math.max(70, bpm);
      const phase = ((t / 1000) % beatSec) / beatSec;
      setPulsePhase(Math.pow(1 - phase, 2));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, bpm]);

  // Global pointer drag for IN / OUT markers
  useEffect(() => {
    if (!dragging) return;

    const handleMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const sec = Math.round(ratio * safeDur);
      if (dragging === "in") {
        onChangeMarkers(Math.min(sec, outSec - 12), outSec);
      } else {
        onChangeMarkers(inSec, Math.max(sec, inSec + 12));
      }
    };

    const handleUp = () => {
      setDragging(null);
      fetch(`/api/tracks/${encodeURIComponent(trackId)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "HOOK_CONFIRMED",
          timestampSec: dragging === "in" ? inSec : outSec,
        }),
      }).catch(() => {});
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
  }, [dragging, safeDur, inSec, outSec, trackId, onChangeMarkers]);

  const handleBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragging) return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * safeDur);
  };

  const inPct = Math.min(100, Math.max(0, (inSec / safeDur) * 100));
  const outPct = Math.min(100, Math.max(0, (outSec / safeDur) * 100));
  const playPct = Math.min(100, Math.max(0, (currentTime / safeDur) * 100));
  const liveBars = isPlaying ? dualDeckEngine.getFrequencyBars(BAR_COUNT) : [];

  return (
    <div className="w-full select-none">
      {/* IN / OUT Timestamp Header Row */}
      <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] font-bold tracking-wider tabular-nums">
        <span className="text-[#C8FF00]">
          IN {formatTime(inSec)}
        </span>
        <span className="text-white/45">
          {playFullSong ? "FULL TRACK MODE" : "DRAG IN / OUT MARKERS TO TUNE DROP"}
        </span>
        <span className="text-[#C8FF00]">
          {playFullSong ? `END ${formatTime(safeDur)}` : `OUT ${formatTime(outSec)}`}
        </span>
      </div>

      {/* Vertical Pill Waveform */}
      <div
        ref={containerRef}
        onClick={handleBarClick}
        className="relative flex h-[clamp(56px,10.5vh,124px)] w-full cursor-pointer items-center gap-px md:gap-[3px]"
      >
        {barHeights.map((baseH, idx) => {
          const barSec = (idx / BAR_COUNT) * safeDur;
          const inHook =
            playFullSong || (barSec >= inSec && barSec <= outSec);
          const isPlayed = barSec <= currentTime;
          const liveAmp = liveBars.length === BAR_COUNT ? liveBars[idx] : null;
          const dynamicScale =
            isPlaying && isPlayed
              ? liveAmp !== null
                ? Math.max(0.22, liveAmp)
                : Math.min(1, baseH + pulsePhase * 0.16)
              : baseH;

          return (
            <div
              key={idx}
              style={{ height: `${Math.round(dynamicScale * 100)}%` }}
              className={`flex-1 rounded-full transition-colors duration-75 ${
                isPlayed && inHook
                  ? "bg-[#C8FF00]"
                  : inHook
                  ? "bg-white/45"
                  : "bg-white/12"
              }`}
            />
          );
        })}

        {/* Draggable IN Marker */}
        {!playFullSong && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging("in");
            }}
            style={{ left: `${inPct}%` }}
            title="Drag IN point"
            className="group absolute inset-y-0 z-20 -ml-2 flex w-4 cursor-grab items-center justify-center active:cursor-grabbing"
          >
            <div className="h-full w-[3px] rounded-full bg-[#C8FF00] shadow-[0_0_12px_rgba(200,255,0,0.9)]" />
            <span className="absolute -top-5 rounded bg-[#C8FF00] px-1 font-mono text-[9px] font-extrabold text-[#080808] opacity-0 transition group-hover:opacity-100">
              IN
            </span>
          </div>
        )}

        {/* Draggable OUT Marker */}
        {!playFullSong && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              setDragging("out");
            }}
            style={{ left: `${outPct}%` }}
            title="Drag OUT point"
            className="group absolute inset-y-0 z-20 -ml-2 flex w-4 cursor-grab items-center justify-center active:cursor-grabbing"
          >
            <div className="h-full w-[3px] rounded-full bg-[#C8FF00] shadow-[0_0_12px_rgba(200,255,0,0.9)]" />
            <span className="absolute -top-5 rounded bg-[#C8FF00] px-1 font-mono text-[9px] font-extrabold text-[#080808] opacity-0 transition group-hover:opacity-100">
              OUT
            </span>
          </div>
        )}

        {/* Glowing White Playhead */}
        <div
          style={{ left: `${playPct}%` }}
          className="pointer-events-none absolute inset-y-0 z-10 w-[3px] -translate-x-1/2 rounded-full bg-white shadow-[0_0_18px_rgba(255,255,255,0.95)]"
        />
      </div>
    </div>
  );
}
