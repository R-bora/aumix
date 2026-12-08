"use client";

import { useEffect, useRef } from "react";

export function WaveformBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric frequency waves
      const layers = [
        { color: "rgba(139, 92, 246, 0.22)", amp: 34, freq: 0.008, speed: 0.022, yBase: h * 0.34 },
        { color: "rgba(6, 182, 212, 0.16)", amp: 28, freq: 0.011, speed: -0.017, yBase: h * 0.42 },
        { color: "rgba(245, 158, 11, 0.08)", amp: 18, freq: 0.015, speed: 0.012, yBase: h * 0.48 },
      ];

      for (const layer of layers) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 8) {
          const env = Math.sin((x / w) * Math.PI);
          const y =
            layer.yBase +
            Math.sin(x * layer.freq + phase * layer.speed * 45) *
              layer.amp *
              env +
            Math.cos(x * layer.freq * 1.9 - phase * 0.9) * 10 * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      phase += 0.025;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#09090B]">
      <div className="absolute inset-0 bg-club-radial" />
      <canvas ref={canvasRef} className="h-full w-full opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#09090B]/40 to-[#09090B]" />
    </div>
  );
}
