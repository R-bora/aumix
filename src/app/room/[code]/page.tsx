"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowUp,
  Disc3,
  Flame,
  Music2,
  Plus,
  Search,
  SkipForward,
  Users,
} from "lucide-react";
import { RoomSnapshot, Track } from "@/types/aumix";
import { formatTime } from "@/lib/set-generator";

export default function GuestRoomPage() {
  const params = useParams<{ code: string }>();
  const roomCode = (params?.code ?? "AMX-79").toUpperCase();

  const [guestId] = useState(() =>
    typeof window !== "undefined"
      ? `guest-${Math.random().toString(36).slice(2, 10)}`
      : "guest-ssr"
  );

  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [customTitle, setCustomTitle] = useState("");
  const [customYoutube, setCustomYoutube] = useState("");
  const [guestName, setGuestName] = useState("");
  const [votedIds, setVotedIds] = useState<Record<string, "up" | "down">>({});
  const [vetoNotice, setVetoNotice] = useState<string | null>(null);
  const [localCountdown, setLocalCountdown] = useState(0);

  // Initial room fetch + guest heartbeat
  const fetchRoom = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomCode)}?guestId=${encodeURIComponent(
          guestId
        )}`
      );
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setRoom(data.room);
        setLocalCountdown(data.room.hookRemainingSec ?? 0);
        setNotFound(false);
      }
    } catch {
      // Retry on next poll
    }
  }, [roomCode, guestId]);

  useEffect(() => {
    fetchRoom();
    const hb = setInterval(fetchRoom, 15_000);
    return () => clearInterval(hb);
  }, [fetchRoom]);

  // Real-time SSE updates from room
  useEffect(() => {
    const es = new EventSource(
      `/api/rooms/${encodeURIComponent(roomCode)}/events?guestId=${encodeURIComponent(
        guestId
      )}`
    );

    es.addEventListener("room", (evt) => {
      try {
        const snapshot = JSON.parse((evt as MessageEvent).data) as RoomSnapshot;
        setRoom(snapshot);
        setLocalCountdown(snapshot.hookRemainingSec ?? 0);
        setNotFound(false);
      } catch {
        // Ignore malformed event
      }
    });

    es.addEventListener("missing", () => {
      setNotFound(true);
    });

    return () => es.close();
  }, [roomCode, guestId]);

  // Smooth 1s local countdown tick between host syncs
  useEffect(() => {
    const timer = setInterval(() => {
      setLocalCountdown((prev) => (room?.isPlaying && prev > 0 ? prev - 1 : prev));
    }, 1000);
    return () => clearInterval(timer);
  }, [room?.isPlaying]);

  // Catalog search
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/tracks?q=${encodeURIComponent(searchQuery)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.tracks.slice(0, 8));
        }
      } catch {
        // Aborted
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleVote = async (queueItemId: string, direction: "up" | "down") => {
    setVotedIds((prev) => ({ ...prev, [queueItemId]: direction }));
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ queueItemId, direction }),
    });
    if (res.ok) {
      const data = await res.json();
      setRoom(data.room);
    }
  };

  const handleSuggestCatalogTrack = async (trackId: string) => {
    const res = await fetch(
      `/api/rooms/${encodeURIComponent(roomCode)}/suggest`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackId,
          suggestedBy: guestName.trim() || "Crowd Guest",
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      setRoom(data.room);
      setVetoNotice("Track added to live crowd queue!");
      setTimeout(() => setVetoNotice(null), 2500);
    }
  };

  const handleSuggestCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    const res = await fetch(
      `/api/rooms/${encodeURIComponent(roomCode)}/suggest`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customTitle: customTitle.trim(),
          youtubeUrlOrId: customYoutube.trim(),
          suggestedBy: guestName.trim() || "Crowd Guest",
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      setRoom(data.room);
      setCustomTitle("");
      setCustomYoutube("");
      setVetoNotice("Custom track queued with auto-estimated drop timestamps!");
      setTimeout(() => setVetoNotice(null), 3000);
    }
  };

  const handleVeto = async () => {
    const res = await fetch(`/api/rooms/${encodeURIComponent(roomCode)}/veto`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestId }),
    });
    if (res.ok) {
      const data = await res.json();
      setRoom(data.snapshot);
      if (data.triggered) {
        setVetoNotice("Majority Veto (>50%) reached! Skipping track now...");
      } else {
        setVetoNotice(
          `Veto recorded (${data.snapshot.vetoCount}/${data.snapshot.vetoThreshold} needed in 15s)`
        );
      }
      setTimeout(() => setVetoNotice(null), 3500);
    }
  };

  const vetoPct = useMemo(() => {
    if (!room) return 0;
    return Math.min(100, Math.round((room.vetoCount / room.vetoThreshold) * 100));
  }, [room]);

  if (notFound) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090B] px-6 text-center">
        <Disc3 className="mb-4 h-12 w-12 text-[#8B5CF6]" />
        <h1 className="text-2xl font-bold text-white">
          Room {roomCode} isn’t live yet
        </h1>
        <p className="mt-2 max-w-sm text-sm text-zinc-400">
          Ask your party host to share their active AUMIX QR code, or launch a
          new party room yourself.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] px-5 py-2.5 text-sm font-bold text-white"
        >
          Go to AUMIX Home
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] pb-16">
      <div className="pointer-events-none fixed inset-0 -z-10 bg-club-radial" />

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#09090B]/90 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between">
          <div className="flex items-center gap-2">
            <Disc3 className="h-5 w-5 text-[#8B5CF6]" />
            <span className="font-extrabold text-white">AUMIX</span>
            <span className="rounded-full bg-[#8B5CF6]/20 px-2.5 py-0.5 font-mono text-xs font-bold text-[#C4B5FD]">
              {roomCode}
            </span>
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-xs text-zinc-300">
            <Users className="h-3.5 w-3.5 text-[#06B6D4]" />
            {room?.activeGuests ?? 1} live
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-5 px-4 pt-5">
        {vetoNotice && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-[#06B6D4]/40 bg-[#06B6D4]/15 px-4 py-2.5 text-center text-xs font-semibold text-[#67E8F9]"
          >
            {vetoNotice}
          </motion.div>
        )}

        {/* Now Playing + Live Hook Countdown + Crowd Veto */}
        <section className="glass-card rounded-3xl p-5 glow-violet">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#F59E0B]">
              <Flame className="h-3 w-3" />
              NOW PLAYING
            </span>
            <span className="font-mono text-xs text-[#06B6D4]">
              Mix in {formatTime(localCountdown)}
            </span>
          </div>

          {room?.activeTrack ? (
            <div className="flex items-center gap-3.5">
              <img
                src={`https://i.ytimg.com/vi/${room.activeTrack.youtubeId}/hqdefault.jpg`}
                alt={room.activeTrack.title}
                className="h-16 w-16 rounded-xl border border-white/10 object-cover"
              />
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-lg font-bold text-white">
                  {room.activeTrack.title}
                </h1>
                <p className="truncate text-sm text-zinc-400">
                  {room.activeTrack.artist}
                </p>
                <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-zinc-400">
                  <span>{room.activeTrack.bpm} BPM</span>
                  <span>•</span>
                  <span>Energy {room.activeTrack.energy}%</span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-400">Syncing with DJ Console...</p>
          )}

          {/* Crowd Veto / Skip Button */}
          <div className="mt-4 space-y-2 border-t border-white/[0.08] pt-4">
            <button
              onClick={handleVeto}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-500/15 py-3 text-sm font-bold text-rose-200 transition active:scale-[0.98] hover:bg-rose-500/25"
            >
              <SkipForward className="h-4 w-4" />
              Veto / Skip Song ({room?.vetoCount ?? 0}/{room?.vetoThreshold ?? 1})
            </button>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                style={{ width: `${vetoPct}%` }}
                className="h-full bg-rose-500 transition-all"
              />
            </div>
            <p className="text-center text-[11px] text-zinc-500">
              If &gt;50% of guests tap Veto within 15s, AUMIX crossfades
              immediately.
            </p>
          </div>
        </section>

        {/* Upvote / Downvote Upcoming Queue */}
        <section className="glass-card rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Music2 className="h-4 w-4 text-[#06B6D4]" />
              Vote Next Drops ({room?.queue.length ?? 0})
            </h2>
            <span className="font-mono text-[11px] text-zinc-400">
              LIVE SORTED
            </span>
          </div>

          <div className="space-y-2.5">
            {(room?.queue ?? []).slice(0, 12).map((item, idx) => {
              const voted = votedIds[item.queueItemId];
              return (
                <div
                  key={item.queueItemId}
                  className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3"
                >
                  <span className="w-5 text-center font-mono text-xs text-zinc-500">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {item.artist} •{" "}
                      <span className="font-mono text-[#06B6D4]">
                        {item.bpm} BPM
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleVote(item.queueItemId, "up")}
                      aria-label="Upvote track"
                      className={`rounded-xl p-2 transition ${
                        voted === "up"
                          ? "bg-emerald-500/25 text-emerald-300"
                          : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.12]"
                      }`}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <span className="min-w-[24px] text-center font-mono text-xs font-bold text-white">
                      {item.score > 0 ? `+${item.score}` : item.score}
                    </span>
                    <button
                      onClick={() => handleVote(item.queueItemId, "down")}
                      aria-label="Downvote track"
                      className={`rounded-xl p-2 transition ${
                        voted === "down"
                          ? "bg-rose-500/25 text-rose-300"
                          : "bg-white/[0.05] text-zinc-400 hover:bg-white/[0.12]"
                      }`}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Search & Suggest a Track */}
        <section className="glass-card rounded-3xl p-5 space-y-4">
          <h2 className="text-base font-bold text-white">
            Suggest a Song to Queue
          </h2>

          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Your name (optional, e.g. Priya)"
            className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#8B5CF6]"
          />

          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search party catalog (e.g. Kala Chashma, Fisher, Drake)..."
              className="w-full rounded-xl border border-white/10 bg-black/40 py-2.5 pl-10 pr-3.5 text-sm text-white outline-none focus:border-[#06B6D4]"
            />
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto">
            {searchResults.map((track) => (
              <div
                key={track.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {track.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-400">
                    {track.artist} • {track.bpm} BPM
                  </p>
                </div>
                <button
                  onClick={() => handleSuggestCatalogTrack(track.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#8B5CF6]/25 px-2.5 py-1.5 text-xs font-semibold text-[#E9D5FF] hover:bg-[#8B5CF6]/40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>
            ))}
          </div>

          {/* Custom Song / YouTube Request */}
          <form
            onSubmit={handleSuggestCustom}
            className="space-y-2.5 border-t border-white/[0.08] pt-4"
          >
            <p className="text-xs font-semibold text-zinc-400">
              Not in catalog? Paste a song title or YouTube link:
            </p>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Song title & artist"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-[#8B5CF6]"
            />
            <input
              type="text"
              value={customYoutube}
              onChange={(e) => setCustomYoutube(e.target.value)}
              placeholder="YouTube URL or Video ID (optional)"
              className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#06B6D4]"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] py-2.5 text-xs font-bold text-white"
            >
              Add Request with Auto-Hook Detection
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
