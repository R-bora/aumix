"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { QueueTrack } from "@/types/aumix";
import { formatTime } from "@/lib/set-generator";

interface TonightsSetModalProps {
  open: boolean;
  onClose: () => void;
  tracks: QueueTrack[];
  onReorder: (from: number, to: number) => void;
  onRemove: (queueItemId: string) => void;
  onApprove?: () => void;
  approveLabel?: string;
}

export function TonightsSetModal({
  open,
  onClose,
  tracks,
  onReorder,
  onRemove,
  onApprove,
  approveLabel = "APPROVE & PLAY",
}: TonightsSetModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-3xl flex-col rounded-3xl border-2 border-white/20 bg-[#080808] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-3xl uppercase tracking-wide text-white">
                  Tonight&apos;s Set ({tracks.length})
                </h2>
                <p className="text-xs text-white/55">
                  BPM-matched queue with hook drop windows &amp; energy meters
                </p>
              </div>
              <button
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/25 text-white/75 hover:border-white hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="modal-scroll flex-1 space-y-2 overflow-y-auto pr-1">
              {tracks.map((track, idx) => {
                const activeBars = Math.max(1, Math.round(track.energy / 10));
                return (
                  <div
                    key={track.queueItemId}
                    className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.03] px-3.5 py-2.5"
                  >
                    <GripVertical className="h-4 w-4 shrink-0 text-white/25" />
                    <span className="w-6 font-mono text-xs text-white/45">
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-lg uppercase tracking-wide text-white">
                        {track.title}
                      </p>
                      <p className="truncate text-xs text-white/60">
                        {track.artist} · {track.bpm} BPM
                      </p>
                    </div>

                    {/* 10-bar diagonal-height lime energy meter */}
                    <div
                      className="hidden h-5 items-end gap-0.5 sm:flex"
                      title={`Energy ${track.energy}%`}
                    >
                      {Array.from({ length: 10 }).map((_, b) => (
                        <span
                          key={b}
                          style={{ height: `${30 + b * 7}%` }}
                          className={`w-1 rounded-sm ${
                            b < activeBars ? "bg-[#C8FF00]" : "bg-white/15"
                          }`}
                        />
                      ))}
                    </div>

                    <span className="font-mono text-xs text-[#C8FF00] tabular-nums">
                      {formatTime(track.hookStartSec)}–{formatTime(track.hookEndSec)}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => idx > 0 && onReorder(idx, idx - 1)}
                        disabled={idx === 0}
                        className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() =>
                          idx < tracks.length - 1 && onReorder(idx, idx + 1)
                        }
                        disabled={idx === tracks.length - 1}
                        className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onRemove(track.queueItemId)}
                        className="rounded-lg p-1.5 text-white/50 hover:bg-white/10 hover:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {onApprove && (
              <button
                onClick={onApprove}
                className="mt-4 w-full rounded-2xl bg-[#C8FF00] py-4 font-display text-2xl uppercase tracking-wider text-[#080808] transition active:scale-[0.98]"
              >
                {approveLabel}
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
