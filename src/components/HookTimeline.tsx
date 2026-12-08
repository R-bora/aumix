"use client";

import { useRef } from "react";
import { Flame } from "lucide-react";
import { formatTime } from "@/lib/set-generator";

interface HookTimelineProps {
  currentTime: number;
  duration: number;
  hookStartSec: number;
  hookEndSec: number;
  playFullSong: boolean;
  onSeek: (sec: number) => void;
}

export function HookTimeline({
  currentTime,
  duration,
  hookStartSec,
  hookEndSec,
  playFullSong,
  onSeek,
}: HookTimelineProps) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const safeDuration = Math.max(duration, hookEndSec + 5, 60);

  const progressPct = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));
  const hookLeftPct = Math.min(100, Math.max(0, (hookStartSec / safeDuration) * 100));
  const hookWidthPct = Math.min(
    100 - hookLeftPct,
    Math.max(4, ((hookEndSec - hookStartSec) / safeDuration) * 100)
  );

  const inDropZone = currentTime >= hookStartSec && currentTime <= hookEndSec;

  const handlePointer = (clientX: number) => {
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSeek(ratio * safeDuration);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono text-zinc-300">
            {formatTime(currentTime)}
          </span>
          <span className="text-zinc-600">/</span>
          <span className="font-mono text-zinc-500">
            {formatTime(safeDuration)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {inDropZone ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#F59E0B]">
              <Flame className="h-3 w-3 animate-pulse" />
              DROP / HOOK ACTIVE
            </span>
          ) : (
            <span className="font-mono text-[11px] text-zinc-400">
              {playFullSong
                ? "FULL TRACK MODE"
                : `HOOK ${formatTime(hookStartSec)} – ${formatTime(hookEndSec)}`}
            </span>
          )}
        </div>
      </div>

      <div
        ref={barRef}
        role="slider"
        aria-label="Track hook timeline"
        aria-valuemin={0}
        aria-valuemax={Math.round(safeDuration)}
        aria-valuenow={Math.round(currentTime)}
        tabIndex={0}
        onClick={(e) => handlePointer(e.clientX)}
        className="group relative h-5 w-full cursor-pointer select-none rounded-full bg-white/[0.06] p-1 transition-all hover:bg-white/[0.09]"
      >
        {/* Highlighted Drop / Hook Zone */}
        <div
          style={{ left: `${hookLeftPct}%`, width: `${hookWidthPct}%` }}
          className="absolute top-1 bottom-1 rounded-full bg-gradient-to-r from-[#8B5CF6]/45 via-[#06B6D4]/45 to-[#F59E0B]/45 ring-1 ring-[#8B5CF6]/50"
          title={`Drop Zone: ${formatTime(hookStartSec)} - ${formatTime(hookEndSec)}`}
        />

        {/* Played Progress */}
        <div
          style={{ width: `${progressPct}%` }}
          className="relative h-full rounded-full bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] transition-[width] duration-100"
        />

        {/* Playhead Thumb */}
        <div
          style={{ left: `calc(${progressPct}% - 7px)` }}
          className="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full border-2 border-white bg-[#06B6D4] shadow-[0_0_12px_rgba(6,182,212,0.9)] transition-transform group-hover:scale-125"
        />
      </div>

      <div className="flex items-center justify-between text-[11px] text-zinc-500">
        <span>Click anywhere on timeline to cue & train cut-points</span>
        <span className="font-mono text-[#06B6D4]">
          Drop Zone: {formatTime(hookStartSec)}–{formatTime(hookEndSec)}
        </span>
      </div>
    </div>
  );
}
