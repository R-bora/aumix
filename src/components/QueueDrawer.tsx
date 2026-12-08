"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  FileAudio,
  ListMusic,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAumixStore } from "@/store/useAumixStore";
import { Track } from "@/types/aumix";
import { formatTime } from "@/lib/set-generator";

interface QueueDrawerProps {
  open: boolean;
  onClose: () => void;
  onSyncQueueToRoom: () => void;
}

export function QueueDrawer({
  open,
  onClose,
  onSyncQueueToRoom,
}: QueueDrawerProps) {
  const {
    queue,
    vibe,
    energyCurve,
    hookIntensity,
    userSession,
    reorderQueue,
    removeFromQueue,
    addLocalTracksToQueue,
    setStatusBanner,
  } = useAumixStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [setName, setSetName] = useState("");
  const [saving, setSaving] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const localTracks: Track[] = Array.from(files)
      .filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/i.test(f.name))
      .map((file, idx) => {
        const cleanName = file.name.replace(/\.[^/.]+$/, "");
        const objectUrl = URL.createObjectURL(file);
        return {
          id: `local-${Date.now()}-${idx}`,
          title: cleanName,
          artist: "Local Audio Deck",
          youtubeId: "k4yXQkG2s1E",
          bpm: 124,
          energy: 90,
          language: "english",
          moods: ["dance"],
          era: "trending",
          year: 2025,
          vibeTags: [vibe],
          hookStartSec: 25,
          hookEndSec: 80,
          fullDurationSec: 210,
          localObjectUrl: objectUrl,
          sourceType: "local",
        };
      });

    if (localTracks.length > 0) {
      addLocalTracksToQueue(localTracks);
      setStatusBanner(
        `Added ${localTracks.length} local audio file(s) & switched to Web Audio Logarithmic Engine`
      );
      setTimeout(() => onSyncQueueToRoom(), 50);
    }
  };

  const handleSaveSet = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const name =
        setName.trim() ||
        `AUMIX ${vibe.replace("-", " ").toUpperCase()} Mix`;
      const res = await fetch("/api/sets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          userEmail: userSession?.email ?? "guest@aumix.party",
          vibe,
          energyCurve,
          hookIntensity,
          trackIds: queue.map((q) => q.id),
        }),
      });
      if (res.ok) {
        setSetName("");
        setStatusBanner(`Saved party set "${name}"`);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card flex h-full w-full max-w-md flex-col border-l border-white/10 bg-[#0d0d12]/95 p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListMusic className="h-5 w-5 text-[#06B6D4]" />
                <h2 className="text-lg font-bold text-white">
                  Live Party Queue ({queue.length})
                </h2>
              </div>
              <button
                onClick={onClose}
                aria-label="Close queue drawer"
                className="rounded-full bg-white/[0.06] p-2 text-zinc-400 hover:bg-white/[0.12] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Local Web Audio Dropzone */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="mb-4 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-dashed border-[#8B5CF6]/40 bg-[#8B5CF6]/10 p-3.5 transition hover:bg-[#8B5CF6]/15"
            >
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-[#8B5CF6]/20 p-2 text-[#C4B5FD]">
                  <Upload className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">
                    Drop Local .MP3 / .WAV Tracks
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Plays natively via Web Audio GainNode &amp; EQ
                  </p>
                </div>
              </div>
              <FileAudio className="h-4 w-4 shrink-0 text-[#06B6D4]" />
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => handleFiles(e.target.files)}
              />
            </div>

            {/* Save Party Set Bar */}
            <div className="mb-4 flex gap-2">
              <input
                type="text"
                value={setName}
                onChange={(e) => setSetName(e.target.value)}
                placeholder="Name this set to save..."
                className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-[#06B6D4]"
              />
              <button
                onClick={handleSaveSet}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/[0.08] px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.14] disabled:opacity-50"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-[#F59E0B]" />
                {saving ? "Saving..." : "Save"}
              </button>
            </div>

            {/* Upcoming Queue Items */}
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {queue.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-zinc-500">
                  Queue is auto-refilling on next mix.
                </div>
              ) : (
                queue.map((item, index) => (
                  <div
                    key={item.queueItemId}
                    className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5 transition hover:border-white/15"
                  >
                    <span className="w-5 text-center font-mono text-xs text-zinc-500">
                      {index + 1}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">
                        {item.title}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                        <span className="truncate">{item.artist}</span>
                        <span>•</span>
                        <span className="font-mono text-[#06B6D4]">
                          {item.bpm} BPM
                        </span>
                        <span>•</span>
                        <span className="font-mono">
                          {formatTime(item.hookStartSec)}
                        </span>
                      </div>
                      {item.suggestedBy && (
                        <span className="mt-0.5 inline-block rounded bg-[#8B5CF6]/20 px-1.5 py-0.5 text-[10px] text-[#C4B5FD]">
                          Requested by {item.suggestedBy}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {item.score !== 0 && (
                        <span
                          className={`mr-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                            item.score > 0
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-rose-500/15 text-rose-400"
                          }`}
                        >
                          {item.score > 0 ? `+${item.score}` : item.score}
                        </span>
                      )}
                      <button
                        onClick={() => {
                          if (index > 0) {
                            reorderQueue(index, index - 1);
                            setTimeout(onSyncQueueToRoom, 30);
                          }
                        }}
                        disabled={index === 0}
                        aria-label="Move track up"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (index < queue.length - 1) {
                            reorderQueue(index, index + 1);
                            setTimeout(onSyncQueueToRoom, 30);
                          }
                        }}
                        disabled={index === queue.length - 1}
                        aria-label="Move track down"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          removeFromQueue(item.queueItemId);
                          setTimeout(onSyncQueueToRoom, 30);
                        }}
                        aria-label="Remove track"
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
