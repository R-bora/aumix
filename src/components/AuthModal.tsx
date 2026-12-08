"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookmarkCheck, LogOut, Sparkles, UserCheck, X } from "lucide-react";
import { useAumixStore } from "@/store/useAumixStore";
import { SavedPartySetRecord } from "@/types/aumix";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onLoadSavedSet?: (setRecord: SavedPartySetRecord) => void;
}

export function AuthModal({ open, onClose, onLoadSavedSet }: AuthModalProps) {
  const { userSession, setUserSession } = useAumixStore();
  const [nameInput, setNameInput] = useState("DJ Rohan");
  const [emailInput, setEmailInput] = useState("rohan@aumix.party");
  const [savedSets, setSavedSets] = useState<SavedPartySetRecord[]>([]);

  useEffect(() => {
    if (!open) return;
    const email = userSession?.email;
    const qs = email ? `?email=${encodeURIComponent(email)}` : "";
    fetch(`/api/sets${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.sets) setSavedSets(data.sets);
      })
      .catch(() => {});
  }, [open, userSession]);

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim()) return;
    setUserSession({
      name: nameInput.trim() || "Party Host",
      email: emailInput.trim(),
      provider: "google",
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card relative w-full max-w-md rounded-3xl p-6 shadow-2xl"
          >
            <button
              onClick={onClose}
              aria-label="Close auth modal"
              className="absolute right-4 top-4 rounded-full bg-white/[0.06] p-2 text-zinc-400 hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-[#8B5CF6]">
              <Sparkles className="h-4 w-4" />
              OPTIONAL PROFILE &amp; SAVED SETS
            </div>

            {!userSession ? (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <h2 className="text-xl font-bold text-white">
                    Save Your Party Sets
                  </h2>
                  <p className="mt-1 text-sm text-zinc-400">
                    Sign in to archive custom playlists and crowd history. No
                    account is ever required to launch a party.
                  </p>
                </div>

                <div className="space-y-3">
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Display name"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#8B5CF6]"
                  />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="Google email"
                    className="w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#06B6D4]"
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
                >
                  <UserCheck className="h-4 w-4" />
                  Continue with Google Profile
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {userSession.name}
                    </p>
                    <p className="font-mono text-xs text-zinc-400">
                      {userSession.email}
                    </p>
                  </div>
                  <button
                    onClick={() => setUserSession(null)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.12]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>

                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    <BookmarkCheck className="h-3.5 w-3.5 text-[#06B6D4]" />
                    Saved Party Sets ({savedSets.length})
                  </h3>

                  {savedSets.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-zinc-500">
                      No saved sets yet. Save your active set from the Queue
                      drawer in Party Mode.
                    </p>
                  ) : (
                    <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                      {savedSets.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 p-3"
                        >
                          <div>
                            <p className="text-sm font-semibold text-white">
                              {s.name}
                            </p>
                            <p className="font-mono text-[11px] text-zinc-400">
                              {s.vibe} • {s.trackIds.length} tracks
                            </p>
                          </div>
                          {onLoadSavedSet && (
                            <button
                              onClick={() => {
                                onLoadSavedSet(s);
                                onClose();
                              }}
                              className="rounded-lg bg-[#8B5CF6]/20 px-3 py-1.5 text-xs font-semibold text-[#C4B5FD] hover:bg-[#8B5CF6]/35"
                            >
                              Load
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
