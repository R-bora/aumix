"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Plus, Search, Upload, X } from "lucide-react";
import { Track } from "@/types/aumix";
import { useAumixStore } from "@/store/useAumixStore";
import { dualDeckEngine } from "@/lib/dual-deck-engine";
import { formatTime } from "@/lib/set-generator";

interface PlayNextModalProps {
  open: boolean;
  onClose: () => void;
  onAfterCue: () => void;
}

export function PlayNextModal({ open, onClose, onAfterCue }: PlayNextModalProps) {
  const { activeDeck, cueTrackOnStandby, addLocalTracksToQueue, vibe } =
    useAumixStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Track[]>([]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/tracks?q=${encodeURIComponent(query)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResults(data.tracks);
        }
      } catch {
        // Ignore aborted search
      }
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const handleSelectTrack = (track: Track) => {
    const standbyId = activeDeck === "A" ? "B" : "A";
    cueTrackOnStandby(track);
    dualDeckEngine.loadTrackOnDeck(standbyId, track, track.hookStartSec, false);
    onAfterCue();
    onClose();
  };

  const handleLocalUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const localTracks: Track[] = Array.from(files)
      .filter((f) => f.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a)$/i.test(f.name))
      .map((file, idx) => ({
        id: `local-${Date.now()}-${idx}`,
        title: file.name.replace(/\.[^/.]+$/, ""),
        artist: "Local Audio File",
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
        localObjectUrl: URL.createObjectURL(file),
        sourceType: "local",
      }));

    if (localTracks.length > 0) {
      addLocalTracksToQueue(localTracks);
      handleSelectTrack(localTracks[0]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82dvh] w-full max-w-xl flex-col rounded-3xl border-2 border-white/20 bg-[#0d0d0f] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-3xl uppercase tracking-wide text-white">
                Play Next
              </h2>
              <button
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/25 text-white/75 hover:border-white hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-3">
              <Search className="absolute left-4 top-3.5 h-4 w-4 text-[#C8FF00]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search a song or artist..."
                className="w-full rounded-2xl border-2 border-[#C8FF00] bg-black px-11 py-3 text-sm text-white placeholder-white/40 outline-none"
              />
            </div>

            {/* Local Audio Drop */}
            <label className="mb-3 flex cursor-pointer items-center justify-between rounded-2xl border border-dashed border-white/25 bg-white/[0.03] px-4 py-2.5 text-xs text-white/75 hover:border-[#C8FF00]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#C8FF00]" />
                Or load a local .MP3 / .WAV track directly onto Deck{" "}
                {activeDeck === "A" ? "B" : "A"}
              </span>
              <input
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => handleLocalUpload(e.target.files)}
              />
            </label>

            <div className="modal-scroll flex-1 space-y-2 overflow-y-auto pr-1">
              {results.map((track) => (
                <button
                  key={track.id}
                  onClick={() => handleSelectTrack(track)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left transition hover:border-[#C8FF00] hover:bg-[#C8FF00]/10"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg uppercase tracking-wide text-white">
                      {track.title}
                    </p>
                    <p className="truncate text-xs text-white/60">
                      {track.artist} · {track.bpm} BPM · Hook{" "}
                      {formatTime(track.hookStartSec)}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[#C8FF00] px-3 py-1 font-display text-xs uppercase text-[#C8FF00]">
                    <Plus className="h-3.5 w-3.5" /> Cue Next
                  </span>
                </button>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
