"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, QrCode, Users, X } from "lucide-react";
import Link from "next/link";

interface QrInviteModalProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  activeGuests: number;
}

export function QrInviteModal({
  open,
  onClose,
  roomCode,
  activeGuests,
}: QrInviteModalProps) {
  const [copied, setCopied] = useState(false);

  const guestPath = `/room/${encodeURIComponent(roomCode)}`;
  const guestUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${guestPath}`
      : `https://aumix.party${guestPath}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(guestUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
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
            initial={{ scale: 0.94, opacity: 0, y: 12 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="glass-card relative w-full max-w-md rounded-3xl p-6 text-center shadow-2xl"
          >
            <button
              onClick={onClose}
              aria-label="Close QR invite modal"
              className="absolute right-4 top-4 rounded-full bg-white/[0.06] p-2 text-zinc-400 transition hover:bg-white/[0.12] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-[#06B6D4]/30 bg-[#06B6D4]/10 px-3 py-1 text-xs font-semibold text-[#06B6D4]">
              <QrCode className="h-3.5 w-3.5" />
              CROWD CONTROL ROOM
            </div>

            <h2 className="text-xl font-bold text-white">
              Let Friends Join Queue
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              No login required. Guests scan to upvote drops, add tracks, or
              veto songs.
            </p>

            <div className="mx-auto my-5 inline-block rounded-2xl bg-white p-4 shadow-[0_0_40px_rgba(139,92,246,0.35)]">
              <QRCodeSVG
                value={guestUrl}
                size={196}
                level="M"
                fgColor="#09090B"
                bgColor="#FFFFFF"
              />
            </div>

            <div className="mb-4 flex items-center justify-center gap-3">
              <div className="rounded-xl border border-[#8B5CF6]/40 bg-[#8B5CF6]/15 px-4 py-2 font-mono text-lg font-bold tracking-widest text-white">
                {roomCode}
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono text-xs text-zinc-300">
                <Users className="h-3.5 w-3.5 text-[#06B6D4]" />
                {activeGuests} online
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                onClick={copyLink}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/[0.12]"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    Copied Link
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-zinc-300" />
                    Copy Invite URL
                  </>
                )}
              </button>
              <Link
                href={guestPath}
                target="_blank"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#06B6D4] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
              >
                <ExternalLink className="h-4 w-4" />
                Open Guest View
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
