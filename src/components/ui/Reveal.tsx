"use client";

import { motion, useInView, useReducedMotion } from "framer-motion";
import { useRef, type ReactNode } from "react";

type RevealVariant = "rise" | "wipe" | "from-left" | "from-right";

type RevealProps = {
  children: ReactNode;
  variant?: RevealVariant;
  /** Seconds to wait before starting, handy for staggering siblings. */
  delay?: number;
  className?: string;
  as?: "div" | "li" | "article" | "section";
};

const EASE = [0.22, 1, 0.36, 1] as const;

const HIDDEN: Record<RevealVariant, Record<string, string | number>> = {
  // Lifts into place with a faint tilt, like a card being set down.
  rise: { opacity: 0, y: 44, rotate: 0.8 },
  // Uncovered from the top edge downwards, like a blind being raised.
  wipe: { opacity: 1, clipPath: "inset(0 0 100% 0)" },
  "from-left": { opacity: 0, x: -56 },
  "from-right": { opacity: 0, x: 56 },
};

const SHOWN: Record<RevealVariant, Record<string, string | number>> = {
  rise: { opacity: 1, y: 0, rotate: 0 },
  wipe: { opacity: 1, clipPath: "inset(0 0 0% 0)" },
  "from-left": { opacity: 1, x: 0 },
  "from-right": { opacity: 1, x: 0 },
};

/**
 * Scroll-triggered entrance. Plays once, and renders plainly for visitors
 * who have asked their device to reduce motion.
 */
export default function Reveal({
  children,
  variant = "rise",
  delay = 0,
  className,
  as = "div",
}: RevealProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement | null>(null);
  // Watch the plain wrapper, never the animated child. A fully clipped or
  // transformed element can report zero visible area and never trigger.
  const inView = useInView(ref, { once: true, margin: "0px 0px -70px 0px" });

  const Outer = as as "div";

  if (reduce) {
    return <Outer className={className}>{children}</Outer>;
  }

  return (
    <Outer
      ref={ref as React.RefObject<HTMLDivElement>}
      className={className}
    >
      <motion.div
        className="h-full"
        initial={HIDDEN[variant]}
        animate={inView ? SHOWN[variant] : HIDDEN[variant]}
        transition={{ duration: 0.85, ease: EASE, delay }}
      >
        {children}
      </motion.div>
    </Outer>
  );
}
