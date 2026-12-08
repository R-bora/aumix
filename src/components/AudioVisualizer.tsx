"use client";

import { useEffect, useRef } from "react";
import { dualDeckEngine } from "@/lib/dual-deck-engine";

interface AudioVisualizerProps {
  isPlaying: boolean;
  bpm: number;
  isHookActive: boolean;
  isCrossfading?: boolean;
  barCount?: number;
  height?: number;
}

export function AudioVisualizer({
  isPlaying,
  bpm,
  isHookActive,
  isCrossfading = false,
  barCount = 36,
  height = 56,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const smoothBars = new Array(barCount).fill(0.12);

    const draw = (time: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(rect.width * dpr)) {
        canvas.width = Math.max(1, Math.floor(rect.width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = rect.width;
      const h = height;
      ctx.clearRect(0, 0, w, h);

      const liveFreq = dualDeckEngine.getFrequencyBars(barCount);
      const beatSec = 60 / Math.max(70, bpm);
      const beatPhase = ((time / 1000) % beatSec) / beatSec;
      const pulse = Math.pow(1 - beatPhase, 2.2);

      const gap = 3;
      const barWidth = Math.max(2, (w - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        let target = 0.08;
        if (isPlaying) {
          if (liveFreq.length === barCount) {
            target = liveFreq[i];
          } else {
            const centerWeight =
              1 - Math.abs(i / (barCount - 1) - 0.5) * 0.7;
            const harmonic =
              Math.abs(Math.sin(time * 0.006 + i * 0.55)) * 0.45 +
              Math.abs(Math.cos(time * 0.011 - i * 0.35)) * 0.25;
            target = Math.min(
              1,
              (0.18 + pulse * (isHookActive ? 0.58 : 0.36) + harmonic * 0.35) *
                centerWeight
            );
          }
        }

        smoothBars[i] += (target - smoothBars[i]) * 0.24;
        const barH = Math.max(4, smoothBars[i] * (h - 4));
        const x = i * (barWidth + gap);
        const y = h - barH;

        const grad = ctx.createLinearGradient(0, y, 0, h);
        if (isCrossfading) {
          grad.addColorStop(0, "#06B6D4");
          grad.addColorStop(1, "#8B5CF6");
        } else if (isHookActive) {
          grad.addColorStop(0, "#F59E0B");
          grad.addColorStop(0.45, "#8B5CF6");
          grad.addColorStop(1, "#06B6D4");
        } else {
          grad.addColorStop(0, "#8B5CF6");
          grad.addColorStop(1, "#06B6D4");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 3);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, bpm, isHookActive, isCrossfading, barCount, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className="w-full select-none rounded-lg"
    />
  );
}
