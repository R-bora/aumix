"use client";

import { useAumixStore } from "@/store/useAumixStore";
import { DeckId, Track } from "@/types/aumix";

interface YTPlayer {
  loadVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  cueVideoById: (opts: { videoId: string; startSeconds?: number }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (e: { target: YTPlayer }) => void;
            onStateChange?: (e: { data: number; target: YTPlayer }) => void;
            onError?: (e: { data: number; target: YTPlayer }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState: {
        UNSTARTED: -1;
        ENDED: 0;
        PLAYING: 1;
        PAUSED: 2;
        BUFFERING: 3;
        CUED: 5;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface WebAudioDeckNodes {
  gainNode: GainNode;
  lowEq: BiquadFilterNode;
  highEq: BiquadFilterNode;
  audioEl: HTMLAudioElement | null;
  mediaSource: MediaElementAudioSourceNode | null;
  loadedUrl: string | null;
  synthTimer: number | null;
  synthStep: number;
  virtualTime: number;
  lastTickMs: number;
}

class DualDeckEngine {
  private ytPlayers: Record<DeckId, YTPlayer | null> = { A: null, B: null };
  private ytLoadedIds: Record<DeckId, string | null> = { A: null, B: null };
  private ytReady: Record<DeckId, boolean> = { A: false, B: false };
  private ytApiLoading = false;
  private ytApiReady = false;

  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBuffer: Uint8Array<ArrayBuffer> | null = null;
  private webDecks: Record<DeckId, WebAudioDeckNodes | null> = {
    A: null,
    B: null,
  };

  private rafId: number | null = null;
  private crossfadeRafId: number | null = null;
  private preBufferedDeck: DeckId | null = null;
  private lastBrokenSkipAt = 0;
  private lastYoutubeFallbackTick = 0;

  public mountYouTubeDecks(containerAId: string, containerBId: string) {
    if (typeof window === "undefined") return;

    const initPlayers = () => {
      if (!window.YT?.Player) return;
      this.ytApiReady = true;
      const store = useAumixStore.getState();

      if (!this.ytPlayers.A) {
        this.ytPlayers.A = new window.YT.Player(containerAId, {
          height: "200",
          width: "200",
          videoId: store.deckA.track?.youtubeId ?? "k4yXQkG2s1E",
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              this.ytReady.A = true;
              const current = useAumixStore.getState().deckA;
              this.ytLoadedIds.A = current.track?.youtubeId ?? null;
              e.target.setVolume(current.volume);
              if (current.track) {
                e.target.seekTo(current.effectiveStartSec, true);
                if (
                  current.isPlaying &&
                  useAumixStore.getState().audioMode === "youtube"
                ) {
                  e.target.playVideo();
                }
              }
            },
            onStateChange: (e) => this.handleYtStateChange("A", e.data),
            onError: (e) => this.handleYtError("A", e.data),
          },
        });
      }

      if (!this.ytPlayers.B) {
        this.ytPlayers.B = new window.YT.Player(containerBId, {
          height: "200",
          width: "200",
          videoId: store.deckB.track?.youtubeId ?? "VNs_cCtdbPc",
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              this.ytReady.B = true;
              const current = useAumixStore.getState().deckB;
              this.ytLoadedIds.B = current.track?.youtubeId ?? null;
              e.target.setVolume(current.volume);
              if (current.track) {
                e.target.cueVideoById({
                  videoId: current.track.youtubeId,
                  startSeconds: current.effectiveStartSec,
                });
              }
            },
            onStateChange: (e) => this.handleYtStateChange("B", e.data),
            onError: (e) => this.handleYtError("B", e.data),
          },
        });
      }
    };

    if (window.YT?.Player) {
      initPlayers();
    } else if (!this.ytApiLoading) {
      this.ytApiLoading = true;
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        initPlayers();
      };
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      document.head.appendChild(script);
    }

    this.startMonitorLoop();
  }

  private handleYtStateChange(deckId: DeckId, stateCode: number) {
    const store = useAumixStore.getState();
    if (store.audioMode !== "youtube") return;
    if (stateCode === 3) {
      store.updateDeck(deckId, { isBuffering: true });
    } else if (stateCode === 1) {
      store.updateDeck(deckId, { isBuffering: false, isPlaying: true });
    } else if (stateCode === 2) {
      store.updateDeck(deckId, { isBuffering: false });
    } else if (stateCode === 0 && store.activeDeck === deckId && !store.isCrossfading) {
      this.triggerCrossfade(1200);
    }
  }

  private handleYtError(deckId: DeckId, errorCode: number) {
    // Error codes 2, 5, 100, 101, 150 indicate unplayable, private, or embed-disabled YouTube IDs
    const store = useAumixStore.getState();
    const deck = deckId === "A" ? store.deckA : store.deckB;
    const brokenTrack = deck.track;
    if (!brokenTrack) return;

    // Report broken track silently to backend
    fetch(`/api/tracks/${encodeURIComponent(brokenTrack.id)}/report-broken`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ errorCode }),
    }).catch(() => {});

    const now = Date.now();
    if (deckId === store.activeDeck && now - this.lastBrokenSkipAt > 800) {
      this.lastBrokenSkipAt = now;
      store.setStatusBanner(
        `Stream unavailable for "${brokenTrack.title}" (YT #${errorCode}) — silent 450ms crossfade to next track`
      );
      setTimeout(() => {
        if (useAumixStore.getState().statusBanner?.includes(brokenTrack.title)) {
          useAumixStore.getState().setStatusBanner(null);
        }
      }, 3500);
      this.triggerCrossfade(450);
    } else if (deckId !== store.activeDeck) {
      // Pre-cued standby deck failed: swap it silently from queue
      const next = store.queue[0];
      if (next) {
        store.setQueue(store.queue.slice(1));
        this.loadTrackOnDeck(deckId, next, next.hookStartSec, false);
      }
    }
  }

  private ensureWebAudio(): boolean {
    if (typeof window === "undefined") return false;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return false;
      this.audioCtx = new Ctx();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = 0.85;

      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);

      this.webDecks.A = this.createWebDeckNodes(1);
      this.webDecks.B = this.createWebDeckNodes(0);
    }
    if (this.audioCtx.state === "suspended") {
      this.audioCtx.resume().catch(() => {});
    }
    return true;
  }

  private createWebDeckNodes(initialGain: number): WebAudioDeckNodes {
    const ctx = this.audioCtx!;
    const gainNode = ctx.createGain();
    gainNode.gain.value = initialGain;

    const lowEq = ctx.createBiquadFilter();
    lowEq.type = "lowshelf";
    lowEq.frequency.value = 120;
    lowEq.gain.value = 0;

    const highEq = ctx.createBiquadFilter();
    highEq.type = "highshelf";
    highEq.frequency.value = 4000;
    highEq.gain.value = 0;

    lowEq.connect(highEq);
    highEq.connect(gainNode);
    gainNode.connect(this.masterGain!);

    return {
      gainNode,
      lowEq,
      highEq,
      audioEl: null,
      mediaSource: null,
      loadedUrl: null,
      synthTimer: null,
      synthStep: 0,
      virtualTime: 0,
      lastTickMs: performance.now(),
    };
  }

  public setDeckEq(deckId: DeckId, band: "low" | "high", gainDb: number) {
    useAumixStore
      .getState()
      .updateDeck(
        deckId,
        band === "low" ? { eqLowGain: gainDb } : { eqHighGain: gainDb }
      );
    const nodes = this.webDecks[deckId];
    if (nodes && this.audioCtx) {
      const target = band === "low" ? nodes.lowEq : nodes.highEq;
      target.gain.setTargetAtTime(gainDb, this.audioCtx.currentTime, 0.03);
    }
  }

  public getFrequencyBars(barCount = 32): number[] {
    if (
      this.analyser &&
      this.freqBuffer &&
      useAumixStore.getState().audioMode === "webaudio"
    ) {
      this.analyser.getByteFrequencyData(this.freqBuffer);
      const step = Math.max(1, Math.floor(this.freqBuffer.length / barCount));
      const bars: number[] = [];
      for (let i = 0; i < barCount; i++) {
        const val = this.freqBuffer[Math.min(i * step, this.freqBuffer.length - 1)];
        bars.push(Math.max(0.08, val / 255));
      }
      return bars;
    }
    return [];
  }

  public switchAudioMode(mode: "youtube" | "webaudio") {
    const store = useAumixStore.getState();
    const prevMode = store.audioMode;
    if (prevMode === mode) return;

    // Pause outgoing engine cleanly
    if (prevMode === "youtube") {
      this.ytPlayers.A?.pauseVideo();
      this.ytPlayers.B?.pauseVideo();
    } else {
      this.stopWebDeck("A");
      this.stopWebDeck("B");
    }

    store.setAudioMode(mode);
    const activeId = store.activeDeck;
    const activeDeck = activeId === "A" ? store.deckA : store.deckB;

    if (activeDeck.track && activeDeck.isPlaying) {
      this.playDeck(activeId);
    }
  }

  public loadTrackOnDeck(
    deckId: DeckId,
    track: Track,
    startSec: number,
    autoPlay: boolean
  ) {
    const store = useAumixStore.getState();
    store.updateDeck(deckId, {
      track,
      currentTime: startSec,
      duration: track.fullDurationSec,
      isPlaying: autoPlay,
      effectiveStartSec: startSec,
    });

    if (store.audioMode === "youtube" && this.ytReady[deckId]) {
      const player = this.ytPlayers[deckId];
      if (player) {
        this.ytLoadedIds[deckId] = track.youtubeId;
        if (autoPlay) {
          player.loadVideoById({ videoId: track.youtubeId, startSeconds: startSec });
        } else {
          player.cueVideoById({ videoId: track.youtubeId, startSeconds: startSec });
        }
      }
    } else if (store.audioMode === "webaudio") {
      this.stopWebDeck(deckId);
      if (autoPlay) {
        this.startWebDeck(deckId, track, startSec);
      }
    }
  }

  public playDeck(deckId: DeckId) {
    const store = useAumixStore.getState();
    const deck = deckId === "A" ? store.deckA : store.deckB;
    if (!deck.track) return;

    store.updateDeck(deckId, { isPlaying: true });

    if (store.audioMode === "youtube") {
      const player = this.ytPlayers[deckId];
      if (player && this.ytReady[deckId]) {
        if (this.ytLoadedIds[deckId] !== deck.track.youtubeId) {
          this.ytLoadedIds[deckId] = deck.track.youtubeId;
          player.loadVideoById({
            videoId: deck.track.youtubeId,
            startSeconds: deck.currentTime,
          });
        } else {
          player.seekTo(deck.currentTime, true);
          player.playVideo();
        }
        player.setVolume(deck.volume);
      }
    } else {
      this.startWebDeck(deckId, deck.track, deck.currentTime);
    }
  }

  public pauseDeck(deckId: DeckId) {
    const store = useAumixStore.getState();
    store.updateDeck(deckId, { isPlaying: false });

    if (store.audioMode === "youtube") {
      this.ytPlayers[deckId]?.pauseVideo();
    } else {
      this.stopWebDeck(deckId);
    }
  }

  public togglePlayPause() {
    const store = useAumixStore.getState();
    const active = store.activeDeck === "A" ? store.deckA : store.deckB;
    if (active.isPlaying) {
      this.pauseDeck(store.activeDeck);
      if (store.isCrossfading) {
        const other: DeckId = store.activeDeck === "A" ? "B" : "A";
        this.pauseDeck(other);
      }
    } else {
      this.playDeck(store.activeDeck);
    }
  }

  public seekDeck(deckId: DeckId, targetSec: number) {
    const store = useAumixStore.getState();
    const deck = deckId === "A" ? store.deckA : store.deckB;
    if (!deck.track) return;

    const clamped = Math.max(0, Math.min(deck.duration - 1, targetSec));
    const prevTime = deck.currentTime;
    store.updateDeck(deckId, { currentTime: clamped });

    if (store.audioMode === "youtube") {
      this.ytPlayers[deckId]?.seekTo(clamped, true);
    } else {
      const nodes = this.webDecks[deckId];
      if (nodes) {
        nodes.virtualTime = clamped;
        if (nodes.audioEl) {
          nodes.audioEl.currentTime = clamped;
        }
      }
    }

    // Send crowdsourced cut-point feedback if scrub delta is meaningful (> 2s)
    const delta = clamped - prevTime;
    if (Math.abs(delta) >= 2) {
      fetch(`/api/tracks/${encodeURIComponent(deck.track.id)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: delta < 0 ? "SCRUB_BACK" : "SCRUB_FORWARD",
          timestampSec: clamped,
          deltaSec: delta,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.track) {
            useAumixStore.getState().updateTrackInState(data.track);
          }
        })
        .catch(() => {});
    }
  }

  public setDeckVolume(deckId: DeckId, volume: number, logarithmic = false) {
    const clamped = Math.max(0, Math.min(100, volume));
    useAumixStore.getState().updateDeck(deckId, { volume: Math.round(clamped) });

    if (useAumixStore.getState().audioMode === "youtube") {
      if (this.ytReady[deckId]) {
        this.ytPlayers[deckId]?.setVolume(Math.round(clamped));
      }
    } else {
      const nodes = this.webDecks[deckId];
      if (nodes && this.audioCtx) {
        const normalized = clamped / 100;
        const gainVal = logarithmic
          ? Math.pow(normalized, 1.8)
          : normalized;
        nodes.gainNode.gain.setTargetAtTime(
          gainVal,
          this.audioCtx.currentTime,
          0.02
        );
      }
    }
  }

  private startWebDeck(deckId: DeckId, track: Track, startSec: number) {
    if (!this.ensureWebAudio() || !this.audioCtx) return;
    const nodes = this.webDecks[deckId];
    if (!nodes) return;

    this.stopWebDeck(deckId);
    nodes.virtualTime = startSec;
    nodes.lastTickMs = performance.now();

    const deckState =
      deckId === "A"
        ? useAumixStore.getState().deckA
        : useAumixStore.getState().deckB;
    nodes.gainNode.gain.setValueAtTime(
      Math.pow(deckState.volume / 100, 1.8),
      this.audioCtx.currentTime
    );

    if (track.localObjectUrl) {
      // Local uploaded .mp3 / .wav / .ogg playback through Web Audio GainNode & EQ
      if (!nodes.audioEl) {
        const audio = new Audio();
        audio.crossOrigin = "anonymous";
        const mediaSource = this.audioCtx.createMediaElementSource(audio);
        mediaSource.connect(nodes.lowEq);
        nodes.audioEl = audio;
        nodes.mediaSource = mediaSource;
      }
      if (nodes.loadedUrl !== track.localObjectUrl) {
        nodes.audioEl.src = track.localObjectUrl;
        nodes.loadedUrl = track.localObjectUrl;
      }
      nodes.audioEl.currentTime = Math.min(
        startSec,
        Math.max(0, (nodes.audioEl.duration || track.fullDurationSec) - 2)
      );
      nodes.audioEl.play().catch(() => {});
    } else {
      // Procedural BPM-synced Web Audio club synthesizer for instant auditioning & logarithmic crossfades
      const stepMs = (60 / Math.max(70, track.bpm) / 2) * 1000;
      const preset = track.synthPreset ?? 0;
      const rootNotes = [55, 61.74, 65.41, 73.42, 49.0]; // A1, B1, C2, D2, G1
      const baseFreq = rootNotes[preset % rootNotes.length];

      const triggerStep = () => {
        if (!this.audioCtx || !this.webDecks[deckId]) return;
        const step = nodes.synthStep++;
        const now = this.audioCtx.currentTime;

        // Kick on quarter beats
        if (step % 2 === 0) {
          const osc = this.audioCtx.createOscillator();
          const kickGain = this.audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(135, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
          kickGain.gain.setValueAtTime(0.65, now);
          kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
          osc.connect(kickGain);
          kickGain.connect(nodes.lowEq);
          osc.start(now);
          osc.stop(now + 0.19);
        }

        // Off-beat hi-hat / synth stab
        if (step % 2 === 1) {
          const osc = this.audioCtx.createOscillator();
          const stabGain = this.audioCtx.createGain();
          const scale = [1, 1.2, 1.5, 1.33, 1.78];
          const noteFreq =
            baseFreq * 4 * scale[(Math.floor(step / 2) + preset) % scale.length];
          osc.type = "triangle";
          osc.frequency.setValueAtTime(noteFreq, now);
          stabGain.gain.setValueAtTime(0.18, now);
          stabGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
          osc.connect(stabGain);
          stabGain.connect(nodes.highEq);
          osc.start(now);
          osc.stop(now + 0.15);
        }

        // Sub bassline
        const subOsc = this.audioCtx.createOscillator();
        const subGain = this.audioCtx.createGain();
        subOsc.type = "sawtooth";
        const bassMult = step % 8 >= 6 ? 1.25 : 1;
        subOsc.frequency.setValueAtTime(baseFreq * bassMult, now);
        subGain.gain.setValueAtTime(0.14, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        subOsc.connect(subGain);
        subGain.connect(nodes.lowEq);
        subOsc.start(now);
        subOsc.stop(now + 0.17);
      };

      triggerStep();
      nodes.synthTimer = window.setInterval(triggerStep, stepMs);
    }
  }

  private stopWebDeck(deckId: DeckId) {
    const nodes = this.webDecks[deckId];
    if (!nodes) return;
    if (nodes.synthTimer !== null) {
      clearInterval(nodes.synthTimer);
      nodes.synthTimer = null;
    }
    if (nodes.audioEl && !nodes.audioEl.paused) {
      nodes.audioEl.pause();
    }
  }

  public triggerCrossfade(overrideDurationMs?: number, sendEarlySkipFeedback = false) {
    const store = useAumixStore.getState();
    if (store.isCrossfading) return;

    const outgoingId = store.activeDeck;
    const incomingId: DeckId = outgoingId === "A" ? "B" : "A";
    const outgoingDeck = outgoingId === "A" ? store.deckA : store.deckB;
    const incomingDeck = incomingId === "A" ? store.deckA : store.deckB;

    if (!incomingDeck.track) return;

    // Optional crowdsourced early-skip feedback if manually skipped well before hookEndSec
    if (
      sendEarlySkipFeedback &&
      outgoingDeck.track &&
      outgoingDeck.currentTime < outgoingDeck.effectiveEndSec - 12
    ) {
      fetch(`/api/tracks/${encodeURIComponent(outgoingDeck.track.id)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EARLY_SKIP",
          timestampSec: outgoingDeck.currentTime,
        }),
      }).catch(() => {});
    }

    const durationMs =
      overrideDurationMs ?? store.crossfadeSec * 1000;

    store.setCrossfadeProgress(true, 0);

    // Pre-buffer & start incoming deck at its hookStartSec
    this.loadTrackOnDeck(
      incomingId,
      incomingDeck.track,
      incomingDeck.effectiveStartSec,
      true
    );
    this.setDeckVolume(incomingId, 0, store.audioMode === "webaudio");

    const startTime = performance.now();

    const stepCrossfade = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / Math.max(250, durationMs));
      const mode = useAumixStore.getState().audioMode;

      // Equal-power / smooth perceptual curve
      const outgoingVol =
        mode === "webaudio"
          ? Math.cos((progress * Math.PI) / 2) * 100
          : (1 - progress) * 100;
      const incomingVol =
        mode === "webaudio"
          ? Math.sin((progress * Math.PI) / 2) * 100
          : progress * 100;

      this.setDeckVolume(outgoingId, outgoingVol, mode === "webaudio");
      this.setDeckVolume(incomingId, incomingVol, mode === "webaudio");
      useAumixStore.getState().setCrossfadeProgress(true, progress);

      if (progress < 1) {
        this.crossfadeRafId = requestAnimationFrame(stepCrossfade);
      } else {
        this.crossfadeRafId = null;
        this.finalizeCrossfade(outgoingId, incomingId);
      }
    };

    if (this.crossfadeRafId !== null) {
      cancelAnimationFrame(this.crossfadeRafId);
    }
    this.crossfadeRafId = requestAnimationFrame(stepCrossfade);
  }

  private finalizeCrossfade(outgoingId: DeckId, incomingId: DeckId) {
    this.pauseDeck(outgoingId);
    this.setDeckVolume(outgoingId, 0, false);
    this.setDeckVolume(incomingId, 100, false);

    useAumixStore.getState().swapDecksAfterCrossfade();
    this.preBufferedDeck = null;

    // Pre-cue the newly loaded standby deck (which is now outgoingId)
    const nextStore = useAumixStore.getState();
    const standbyDeck = outgoingId === "A" ? nextStore.deckA : nextStore.deckB;
    if (standbyDeck.track) {
      this.loadTrackOnDeck(
        outgoingId,
        standbyDeck.track,
        standbyDeck.effectiveStartSec,
        false
      );
    }
  }

  private startMonitorLoop() {
    if (this.rafId !== null) return;
    let lastStoreSync = 0;

    const tick = (now: number) => {
      const store = useAumixStore.getState();
      const activeId = store.activeDeck;
      const standbyId: DeckId = activeId === "A" ? "B" : "A";
      const activeDeck = activeId === "A" ? store.deckA : store.deckB;
      const standbyDeck = standbyId === "A" ? store.deckA : store.deckB;

      if (activeDeck.isPlaying && activeDeck.track) {
        let currentTime = activeDeck.currentTime;
        let duration = activeDeck.duration;

        if (store.audioMode === "youtube") {
          const player = this.ytPlayers[activeId];
          const pState = player?.getPlayerState?.();
          if (player && this.ytReady[activeId] && pState === 1) {
            const ytTime = player.getCurrentTime();
            const ytDur = player.getDuration();
            if (Number.isFinite(ytTime) && ytTime > 0) {
              currentTime = ytTime;
            }
            if (Number.isFinite(ytDur) && ytDur > 10) {
              duration = ytDur;
            }
            this.lastYoutubeFallbackTick = now;
          } else {
            // Smooth fallback clock while iframe initializes or buffers
            if (this.lastYoutubeFallbackTick === 0) {
              this.lastYoutubeFallbackTick = now;
            }
            const dt = (now - this.lastYoutubeFallbackTick) / 1000;
            this.lastYoutubeFallbackTick = now;
            if (dt > 0 && dt < 1 && pState !== 2) {
              currentTime = activeDeck.currentTime + dt;
            }
          }
        } else {
          const nodes = this.webDecks[activeId];
          if (nodes) {
            if (nodes.audioEl && activeDeck.track.localObjectUrl) {
              currentTime = nodes.audioEl.currentTime;
              if (Number.isFinite(nodes.audioEl.duration) && nodes.audioEl.duration > 5) {
                duration = nodes.audioEl.duration;
              }
            } else {
              const dt = (now - nodes.lastTickMs) / 1000;
              nodes.lastTickMs = now;
              nodes.virtualTime += dt;
              currentTime = nodes.virtualTime;
            }
          }
        }

        if (now - lastStoreSync > 120) {
          lastStoreSync = now;
          store.updateDeck(activeId, { currentTime, duration });
        }

        const endTarget = activeDeck.playFullSong
          ? Math.max(30, duration - 1)
          : activeDeck.effectiveEndSec;
        const timeLeft = endTarget - currentTime;

        // Pre-buffer standby deck 9s before transition
        if (
          !store.isCrossfading &&
          timeLeft <= store.crossfadeSec + 4 &&
          this.preBufferedDeck !== standbyId &&
          standbyDeck.track
        ) {
          this.preBufferedDeck = standbyId;
          if (store.audioMode === "youtube" && this.ytReady[standbyId]) {
            this.ytLoadedIds[standbyId] = standbyDeck.track.youtubeId;
            this.ytPlayers[standbyId]?.cueVideoById({
              videoId: standbyDeck.track.youtubeId,
              startSeconds: standbyDeck.effectiveStartSec,
            });
          }
        }

        // Auto-crossfade when reaching endTimestamp - crossfadeDuration
        if (!store.isCrossfading && timeLeft <= store.crossfadeSec) {
          this.triggerCrossfade();
        }
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.crossfadeRafId !== null) {
      cancelAnimationFrame(this.crossfadeRafId);
      this.crossfadeRafId = null;
    }
    this.stopWebDeck("A");
    this.stopWebDeck("B");
    this.ytPlayers.A?.destroy();
    this.ytPlayers.B?.destroy();
    this.ytPlayers = { A: null, B: null };
    this.ytReady = { A: false, B: false };
    this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
  }
}

export const dualDeckEngine = new DualDeckEngine();
