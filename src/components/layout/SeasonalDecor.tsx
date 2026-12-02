"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SeasonalIntensity, SeasonalThemeId } from "@/lib/seasonal";

type SeasonalDecorProps = {
  theme: SeasonalThemeId;
  intensity: SeasonalIntensity;
  greeting: string;
};

const GREETING_DISMISSED_KEY = "omsp_season_greeting_dismissed";
const BULB_COUNT = 36;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function StringLights() {
  return (
    <div className="season-lights" aria-hidden="true">
      {Array.from({ length: BULB_COUNT }, (_, i) => (
        <span key={i} className="season-bulb" />
      ))}
    </div>
  );
}

type Flake = { x: number; y: number; r: number; speed: number; drift: number; phase: number };

function Snow() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let flakes: Flake[] = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      width = window.innerWidth;
      height = window.innerHeight;

      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Fewer flakes on small screens to keep phones smooth.
      const count = width < 640 ? 28 : 64;

      flakes = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 2.2,
        speed: 0.25 + Math.random() * 0.7,
        drift: 0.2 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      }));
    }

    function draw(time: number) {
      ctx!.clearRect(0, 0, width, height);
      ctx!.fillStyle = "rgba(255, 255, 255, 0.8)";

      for (const flake of flakes) {
        flake.y += flake.speed;
        flake.x += Math.sin(time / 1500 + flake.phase) * flake.drift;

        if (flake.y > height + 4) {
          flake.y = -4;
          flake.x = Math.random() * width;
        }

        ctx!.beginPath();
        ctx!.arc(flake.x, flake.y, flake.r, 0, Math.PI * 2);
        ctx!.fill();
      }

      frame = requestAnimationFrame(draw);
    }

    function onVisibility() {
      cancelAnimationFrame(frame);

      if (!document.hidden) frame = requestAnimationFrame(draw);
    }

    resize();
    frame = requestAnimationFrame(draw);

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="season-snow" aria-hidden="true" />;
}

type Piece = {
  x: number;
  y: number;
  w: number;
  h: number;
  speed: number;
  sway: number;
  phase: number;
  spin: number;
  angle: number;
  color: string;
};

const CONFETTI_COLORS = ["#f5c451", "#fde68a", "#e5e7eb", "#a5b4fc", "#ffffff"];

/** Slow golden and silver confetti for the New Year theme. */
function Confetti() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (!canvas || !ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let pieces: Piece[] = [];

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      width = window.innerWidth;
      height = window.innerHeight;

      canvas!.width = width * dpr;
      canvas!.height = height * dpr;
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = width < 640 ? 22 : 48;

      pieces = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        w: 4 + Math.random() * 5,
        h: 7 + Math.random() * 7,
        speed: 0.35 + Math.random() * 0.8,
        sway: 0.3 + Math.random() * 0.8,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.05,
        angle: Math.random() * Math.PI,
        color:
          CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      }));
    }

    function draw(time: number) {
      ctx!.clearRect(0, 0, width, height);

      for (const piece of pieces) {
        piece.y += piece.speed;
        piece.x += Math.sin(time / 1400 + piece.phase) * piece.sway;
        piece.angle += piece.spin;

        if (piece.y > height + 12) {
          piece.y = -12;
          piece.x = Math.random() * width;
        }

        ctx!.save();
        ctx!.translate(piece.x, piece.y);
        ctx!.rotate(piece.angle);
        ctx!.fillStyle = piece.color;
        ctx!.globalAlpha = 0.85;
        ctx!.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
        ctx!.restore();
      }

      frame = requestAnimationFrame(draw);
    }

    function onVisibility() {
      cancelAnimationFrame(frame);

      if (!document.hidden) frame = requestAnimationFrame(draw);
    }

    resize();
    frame = requestAnimationFrame(draw);

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="season-snow" aria-hidden="true" />;
}

export default function SeasonalDecor({ theme, intensity, greeting }: SeasonalDecorProps) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const [greetingOpen, setGreetingOpen] = useState(false);

  // The theme belongs to the public site, so strip it while in the admin area.
  useEffect(() => {
    if (isAdmin) {
      delete document.body.dataset.season;
      delete document.body.dataset.seasonIntensity;
    } else {
      document.body.dataset.season = theme;
      document.body.dataset.seasonIntensity = intensity;
    }
  }, [isAdmin, intensity, theme]);

  useEffect(() => {
    try {
      setGreetingOpen(
        Boolean(greeting) &&
          window.sessionStorage.getItem(`${GREETING_DISMISSED_KEY}_${theme}`) !== "1"
      );
    } catch {
      setGreetingOpen(Boolean(greeting));
    }
  }, [greeting, theme]);

  if (isAdmin) return null;

  function dismissGreeting() {
    setGreetingOpen(false);

    try {
      window.sessionStorage.setItem(`${GREETING_DISMISSED_KEY}_${theme}`, "1");
    } catch {
      // Not critical if storage is unavailable.
    }
  }

  return (
    <>
      <StringLights />

      {intensity === "festive" &&
        (theme === "new_year" ? <Confetti /> : <Snow />)}

      {greetingOpen && (
        <div className="season-greeting" role="status">
          <span>{greeting}</span>

          <button
            type="button"
            onClick={dismissGreeting}
            aria-label="Dismiss greeting"
            className="season-greeting-close"
          >
            &times;
          </button>
        </div>
      )}
    </>
  );
}
