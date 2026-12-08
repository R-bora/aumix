"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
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
  const [tab, setTab] = useState<"queue" | "add">("queue");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [customTitle, setCustomTitle] = useState("");
  const [customYoutube, setCustomYoutube] = useState("");
  const [votedIds, setVotedIds] = useState<Record<string, "up" | "down">>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [localCountdown, setLocalCountdown] = useState(0);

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
        // Ignore malformed SSE
      }
    });

    es.addEventListener("missing", () => setNotFound(true));
    return () => es.close();
  }, [roomCode, guestId]);

  useEffect(() => {
    const timer = setInterval(() => {
      setLocalCountdown((prev) =>
        room?.isPlaying && prev > 0 ? prev - 1 : prev
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [room?.isPlaying]);

  useEffect(() => {
    if (tab !== "add") return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/tracks?q=${encodeURIComponent(searchQuery)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.tracks.slice(0, 12));
        }
      } catch {
        // Aborted
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, tab]);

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
        body: JSON.stringify({ trackId, suggestedBy: "Crowd Guest" }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      setRoom(data.room);
      setTab("queue");
      setNotice("ADDED TO QUEUE");
      setTimeout(() => setNotice(null), 2500);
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
          suggestedBy: "Crowd Guest",
        }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      setRoom(data.room);
      setCustomTitle("");
      setCustomYoutube("");
      setTab("queue");
      setNotice("REQUEST QUEUED");
      setTimeout(() => setNotice(null), 2500);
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
      setNotice(
        data.triggered
          ? "MAJORITY VETO PASSED — SKIPPING!"
          : `VETO ${data.snapshot.vetoCount}/${data.snapshot.vetoThreshold}`
      );
      setTimeout(() => setNotice(null), 3000);
    }
  };

  const vetoPct = useMemo(() => {
    if (!room) return 0;
    return Math.min(
      100,
      Math.round((room.vetoCount / room.vetoThreshold) * 100)
    );
  }, [room]);

  if (notFound) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center overflow-hidden bg-[#080808] px-6 text-center">
        <span className="font-display text-4xl text-[#C8FF00]">AUMIX</span>
        <h1 className="mt-4 font-display text-3xl uppercase text-white">
          Room {roomCode} Isn&apos;t Live Yet
        </h1>
        <p className="mt-2 max-w-xs text-sm text-white/60">
          Scan your host&apos;s active QR code or launch a fresh party set.
        </p>
        <Link
          href="/"
          className="mt-6 rounded-full bg-[#C8FF00] px-6 py-3 font-display text-lg uppercase text-[#080808]"
        >
          Go To AUMIX →
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto flex h-dvh max-w-lg flex-col overflow-hidden bg-[#080808] px-4 py-4">
      {/* Header */}
      <header className="flex shrink-0 items-center justify-between pb-3">
        <div className="flex items-center gap-2.5">
          <span className="font-display text-2xl uppercase text-[#C8FF00]">
            AUMIX
          </span>
          <span className="rounded-full border border-[#C8FF00]/50 px-2.5 py-0.5 font-mono text-xs font-bold text-[#C8FF00]">
            {roomCode}
          </span>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1 font-mono text-xs text-white/80">
          <Users className="h-3.5 w-3.5 text-[#C8FF00]" />
          {room?.activeGuests ?? 1} LIVE
        </div>
      </header>

      {/* Now Playing Compact Hero */}
      <section className="shrink-0 rounded-3xl border-2 border-white/20 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#C8FF00]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#C8FF00]" />
            LIVE NOW
          </span>
          <span className="tabular-nums text-white/70">
            MIX IN {formatTime(localCountdown)}
          </span>
        </div>

        {room?.activeTrack ? (
          <div className="mt-2">
            <h1 className="line-clamp-2 font-display text-3xl uppercase leading-[0.92] text-white">
              {room.activeTrack.title}
            </h1>
            <p className="mt-1 truncate text-xs font-medium text-white/65">
              {room.activeTrack.artist} · {room.activeTrack.bpm} BPM
            </p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-white/50">Syncing DJ deck...</p>
        )}

        <div className="mt-3 flex items-center gap-2">
          <button
            onClick={handleVeto}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-rose-500/60 bg-rose-500/15 py-2.5 font-display text-base uppercase tracking-wider text-rose-200 active:scale-[0.98]"
          >
            <SkipForward className="h-4 w-4" />
            Veto / Skip ({room?.vetoCount ?? 0}/{room?.vetoThreshold ?? 1})
          </button>
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
          <div
            style={{ width: `${vetoPct}%` }}
            className="h-full bg-rose-500 transition-all"
          />
        </div>
      </section>

      {/* Tab Switcher: Vote Queue vs Suggest Song */}
      <div className="my-3 flex shrink-0 items-center justify-between gap-2">
        <div className="flex flex-1 gap-2">
          <button
            onClick={() => setTab("queue")}
            className={`flex-1 rounded-full border-2 py-2 font-display text-sm uppercase tracking-wider transition ${
              tab === "queue"
                ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                : "border-white/20 text-white/75"
            }`}
          >
            Vote Queue ({room?.queue.length ?? 0})
          </button>
          <button
            onClick={() => setTab("add")}
            className={`flex-1 rounded-full border-2 py-2 font-display text-sm uppercase tracking-wider transition ${
              tab === "add"
                ? "border-[#C8FF00] bg-[#C8FF00] text-[#080808]"
                : "border-white/20 text-white/75"
            }`}
          >
            + Suggest Song
          </button>
        </div>
      </div>

      {notice && (
        <div className="mb-2 shrink-0 rounded-xl bg-[#C8FF00] px-3 py-1.5 text-center font-display text-xs uppercase tracking-wider text-[#080808]">
          {notice}
        </div>
      )}

      {/* Inner Scroll Container (Outer viewport stays 100dvh no-scroll) */}
      <section className="modal-scroll min-h-0 flex-1 overflow-y-auto pr-1">
        {tab === "queue" ? (
          <div className="space-y-2">
            {(room?.queue ?? []).slice(0, 20).map((item, idx) => {
              const voted = votedIds[item.queueItemId];
              return (
                <div
                  key={item.queueItemId}
                  className="flex items-center gap-3 rounded-2xl border border-white/15 bg-white/[0.03] px-3.5 py-2.5"
                >
                  <span className="w-5 font-mono text-xs text-white/40">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-lg uppercase tracking-wide text-white">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-white/60">
                      {item.artist} · {item.bpm} BPM
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleVote(item.queueItemId, "up")}
                      className={`rounded-xl p-2 ${
                        voted === "up"
                          ? "bg-[#C8FF00] text-[#080808]"
                          : "bg-white/10 text-white"
                      }`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[20px] text-center font-mono text-xs font-bold text-[#C8FF00]">
                      {item.score}
                    </span>
                    <button
                      onClick={() => handleVote(item.queueItemId, "down")}
                      className={`rounded-xl p-2 ${
                        voted === "down"
                          ? "bg-rose-500 text-white"
                          : "bg-white/10 text-white/70"
                      }`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#C8FF00]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search catalog..."
                className="w-full rounded-2xl border-2 border-[#C8FF00] bg-black py-2.5 pl-10 pr-3 text-sm text-white outline-none"
              />
            </div>

            <div className="space-y-1.5">
              {searchResults.map((track) => (
                <button
                  key={track.id}
                  onClick={() => handleSuggestCatalogTrack(track.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/[0.03] px-3 py-2 text-left hover:border-[#C8FF00]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-display text-base uppercase text-white">
                      {track.title}
                    </p>
                    <p className="truncate text-[11px] text-white/60">
                      {track.artist}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#C8FF00] px-2.5 py-1 font-display text-xs uppercase text-[#080808]">
                    <Plus className="h-3 w-3" /> Add
                  </span>
                </button>
              ))}
            </div>

            <form
              onSubmit={handleSuggestCustom}
              className="space-y-2 border-t border-white/15 pt-3"
            >
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Or enter custom song title"
                className="w-full rounded-xl border border-white/20 bg-black px-3 py-2 text-xs text-white outline-none focus:border-[#C8FF00]"
              />
              <input
                type="text"
                value={customYoutube}
                onChange={(e) => setCustomYoutube(e.target.value)}
                placeholder="YouTube link / ID (optional)"
                className="w-full rounded-xl border border-white/20 bg-black px-3 py-2 font-mono text-xs text-white outline-none focus:border-[#C8FF00]"
              />
              <button
                type="submit"
                className="w-full rounded-2xl bg-[#C8FF00] py-2.5 font-display text-base uppercase text-[#080808]"
              >
                Queue Custom Song →
              </button>
            </form>
          </div>
        )}
      </section>
    </main>
  );
}
