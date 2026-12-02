"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SeasonalIntensity } from "@/lib/seasonal";

type SeasonalDecorProps = {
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

export default function SeasonalDecor({ intensity, greeting }: SeasonalDecorProps) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");
  const [greetingOpen, setGreetingOpen] = useState(false);

  // The theme belongs to the public site, so strip it while in the admin area.
  useEffect(() => {
    if (isAdmin) {
      delete document.body.dataset.season;
      delete document.body.dataset.seasonIntensity;
    } else {
      document.body.dataset.season = "christmas";
      document.body.dataset.seasonIntensity = intensity;
    }
  }, [isAdmin, intensity]);

  useEffect(() => {
    try {
      setGreetingOpen(
        Boolean(greeting) &&
          window.sessionStorage.getItem(GREETING_DISMISSED_KEY) !== "1"
      );
    } catch {
      setGreetingOpen(Boolean(greeting));
    }
  }, [greeting]);

  if (isAdmin) return null;

  function dismissGreeting() {
    setGreetingOpen(false);

    try {
      window.sessionStorage.setItem(GREETING_DISMISSED_KEY, "1");
    } catch {
      // Not critical if storage is unavailable.
    }
  }

  return (
    <>
      <StringLights />

      {intensity === "festive" && <Snow />}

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
