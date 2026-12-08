"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, ExternalLink, Users, X } from "lucide-react";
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border-2 border-white/20 bg-[#0d0d0f] p-6 text-center shadow-2xl"
          >
            <button
              onClick={onClose}
              aria-label="Close QR invite modal"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/25 text-white/75 hover:border-white hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#C8FF00]">
              CROWD CONTROL ROOM
            </span>

            <h2 className="mt-1 font-display text-3xl uppercase tracking-wide text-white">
              Let Friends Join Queue
            </h2>
            <p className="mt-1 text-xs text-white/60">
              No login required. Scan to upvote drops, add songs, or veto.
            </p>

            <div className="mx-auto my-5 inline-block rounded-2xl border-4 border-[#C8FF00] bg-white p-3.5 shadow-[0_0_36px_rgba(200,255,0,0.28)]">
              <QRCodeSVG
                value={guestUrl}
                size={186}
                level="M"
                fgColor="#080808"
                bgColor="#FFFFFF"
              />
            </div>

            <div className="mb-4 flex items-center justify-center gap-3">
              <div className="rounded-xl border-2 border-[#C8FF00] bg-[#C8FF00]/15 px-4 py-1.5 font-mono text-lg font-bold tracking-widest text-[#C8FF00]">
                {roomCode}
              </div>
              <div className="flex items-center gap-1.5 rounded-xl border-2 border-white/20 px-3 py-1.5 font-mono text-xs text-white/80">
                <Users className="h-3.5 w-3.5 text-[#C8FF00]" />
                {activeGuests} LIVE
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                onClick={copyLink}
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-white/25 px-4 py-2.5 font-display text-sm uppercase tracking-wider text-white transition hover:border-white"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#C8FF00]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Link
                  </>
                )}
              </button>
              <Link
                href={guestPath}
                target="_blank"
                className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#C8FF00] px-4 py-2.5 font-display text-sm uppercase tracking-wider text-[#080808] transition hover:opacity-95"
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
