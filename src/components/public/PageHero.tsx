import type { ReactNode } from "react";
import Reveal from "@/components/ui/Reveal";

type PageHeroProps = {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  /** Buttons or links shown under the lede. */
  children?: ReactNode;
};

/**
 * Opening band for every inner page. Dark ocean, large serif title and a
 * short sand rule, so each page starts the same way the landing page does.
 */
export default function PageHero({
  eyebrow,
  title,
  lede,
  children,
}: PageHeroProps) {
  return (
    <section className="relative bg-ocean-900 pb-20 pt-36 md:pb-28 md:pt-44">
      <div className="section-container">
        <Reveal variant="rise" className="max-w-3xl">
          <span aria-hidden="true" className="mb-6 block h-[3px] w-12 bg-sand-300" />

          <span className="section-eyebrow">{eyebrow}</span>

          <h1 className="mt-4 font-display text-5xl leading-[1.05] text-white md:text-7xl">
            {title}
          </h1>

          {lede && (
            <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-200/90">
              {lede}
            </p>
          )}

          {children && (
            <div className="mt-9 flex flex-wrap gap-4">{children}</div>
          )}
        </Reveal>
      </div>
    </section>
  );
}
