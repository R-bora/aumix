"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BatteryCharging, LockKeyholeOpen, SkipForward } from "lucide-react";
import { formatTime } from "@/lib/set-generator";

interface OledDimOverlayProps {
  open: boolean;
  onUnlock: () => void;
  onSkipNext: () => void;
  trackTitle: string;
  trackArtist: string;
  remainingSec: number;
}

export function OledDimOverlay({
  open,
  onUnlock,
  onSkipNext,
  trackTitle,
  trackArtist,
  remainingSec,
}: OledDimOverlayProps) {
  const [clock, setClock] = useState("");
  const [unlockClicks, setUnlockClicks] = useState(0);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 15_000);
    return () => clearInterval(id);
  }, []);

  const handleUnlockTap = () => {
    const next = unlockClicks + 1;
    if (next >= 2) {
      setUnlockClicks(0);
      onUnlock();
    } else {
      setUnlockClicks(next);
      setTimeout(() => setUnlockClicks(0), 1400);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-between bg-[#000000] px-6 py-12 text-center select-none"
        >
          <div className="flex items-center gap-2 font-mono text-xs text-zinc-600">
            <BatteryCharging className="h-4 w-4 text-emerald-500/70" />
            OLED POCKET &amp; BATTERY SAVER • WAKE LOCK ACTIVE
          </div>

          <div className="space-y-4">
            <div className="font-mono text-6xl font-bold tracking-tight text-zinc-300 sm:text-7xl">
              {clock || "00:00"}
            </div>
            <div className="space-y-1">
              <p className="text-base font-medium text-zinc-400">
                {trackTitle || "AUMIX Autonomous Mix"}
              </p>
              <p className="text-xs text-zinc-600">
                {trackArtist} • Next mix in{" "}
                <span className="font-mono text-zinc-400">
                  {formatTime(remainingSec)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex w-full max-w-xs flex-col gap-3">
            <button
              onClick={onSkipNext}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-3.5 text-sm font-medium text-zinc-300 active:scale-95"
            >
              <SkipForward className="h-4 w-4 text-[#06B6D4]" />
              Quick Mix Next
            </button>

            <button
              onClick={handleUnlockTap}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/[0.06] bg-transparent px-5 py-3 text-xs font-mono text-zinc-500 transition hover:text-zinc-300"
            >
              <LockKeyholeOpen className="h-3.5 w-3.5" />
              {unlockClicks === 1
                ? "Tap once more to wake console"
                : "Double-tap to exit OLED Dim Mode"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
