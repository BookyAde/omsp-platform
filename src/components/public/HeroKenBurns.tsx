"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export type HeroSlide = {
  src: string;
  alt: string;
  /** Skip the image optimiser, used for the bundled SVG artwork. */
  unoptimized?: boolean;
};

const SLIDE_MS = 9000;

/**
 * Full-bleed hero background. Each slide slowly zooms and drifts (Ken Burns)
 * while the slides crossfade. With one slide, or when the visitor has reduced
 * motion turned on, it shows a still image.
 */
export default function HeroKenBurns({ slides }: { slides: HeroSlide[] }) {
  const [active, setActive] = useState(0);
  const [previous, setPrevious] = useState<number | null>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");

    setReduced(query.matches);

    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);

    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reduced || slides.length < 2) return;

    const timer = window.setInterval(() => {
      setActive((current) => {
        setPrevious(current);
        return (current + 1) % slides.length;
      });
    }, SLIDE_MS);

    return () => window.clearInterval(timer);
  }, [reduced, slides.length]);

  function goTo(index: number) {
    if (index === active) return;

    setPrevious(active);
    setActive(index);
  }

  if (slides.length === 0) return null;

  return (
    <>
      <div className="absolute inset-0" aria-hidden="true">
        {slides.map((slide, index) => {
          const isActive = index === active;
          const isPrevious = index === previous;
          const animate = !reduced && (isActive || isPrevious);

          return (
            <div
              key={`${slide.src}-${index}`}
              className="absolute inset-0 overflow-hidden transition-opacity duration-[1600ms] ease-in-out"
              style={{ opacity: isActive ? 1 : 0 }}
            >
              <div
                className={`absolute inset-0 ${
                  animate ? `kenburns kenburns-${index % 4}` : ""
                }`}
              >
                <Image
                  src={slide.src}
                  alt=""
                  fill
                  sizes="100vw"
                  quality={72}
                  priority={index === 0}
                  unoptimized={slide.unoptimized}
                  className="object-cover"
                />
              </div>
            </div>
          );
        })}

        {/* Keeps the headline readable over any photo. */}
        <div className="absolute inset-0 bg-gradient-to-r from-ocean-950/90 via-ocean-950/60 to-ocean-950/25" />
        <div className="absolute inset-0 bg-gradient-to-t from-ocean-950/70 via-transparent to-ocean-950/40" />
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-6 right-6 z-20 flex items-center gap-2 sm:bottom-8 sm:right-10">
          {slides.map((slide, index) => (
            <button
              key={`${slide.src}-dot-${index}`}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Show hero image ${index + 1} of ${slides.length}`}
              aria-current={index === active}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === active
                  ? "w-8 bg-teal-300"
                  : "w-3 bg-white/35 hover:bg-white/60"
              }`}
            />
          ))}
        </div>
      )}
    </>
  );
}
