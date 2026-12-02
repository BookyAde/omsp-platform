import Link from "next/link";
import { createServerSupabaseClient } from "@/lib/supabase";
import HeroKenBurns, { type HeroSlide } from "@/components/public/HeroKenBurns";

const MAX_SLIDES = 5;
const MIN_SLIDES = 3;

// Artwork shown until enough real photos are marked "featured" in the gallery.
const DEFAULT_SLIDES: HeroSlide[] = [
  {
    src: "/images/hero/coast-dawn.svg",
    alt: "Dawn over the ocean",
    unoptimized: true,
  },
  {
    src: "/images/hero/underwater-light.svg",
    alt: "Sunlight through ocean water",
    unoptimized: true,
  },
  {
    src: "/images/hero/deep-current.svg",
    alt: "Deep ocean currents",
    unoptimized: true,
  },
];

type FeaturedItem = {
  title: string;
  image_url: string;
  image_urls: string[] | null;
};

async function getHeroSlides(): Promise<HeroSlide[]> {
  const featured: HeroSlide[] = [];

  try {
    const supabase = await createServerSupabaseClient();

    const { data } = await supabase
      .from("gallery_items")
      .select("title, image_url, image_urls")
      .eq("is_published", true)
      .eq("is_featured", true)
      .order("created_at", { ascending: false })
      .limit(MAX_SLIDES);

    for (const item of (data ?? []) as FeaturedItem[]) {
      const photos = item.image_urls?.length
        ? item.image_urls
        : item.image_url
        ? [item.image_url]
        : [];

      for (const src of photos) {
        if (featured.length < MAX_SLIDES) {
          featured.push({ src, alt: item.title });
        }
      }
    }
  } catch (err) {
    console.error("Hero slides failed to load:", err);
  }

  // Fill up to three slides with the bundled artwork. Once three or more
  // photos are featured, the artwork drops out completely.
  const slides = [...featured];

  for (const fallback of DEFAULT_SLIDES) {
    if (slides.length >= MIN_SLIDES) break;
    slides.push(fallback);
  }

  return slides;
}

export default async function HeroSection() {
  const slides = await getHeroSlides();

  return (
    <section className="relative min-h-screen flex items-center overflow-hidden bg-hero-gradient">
      <HeroKenBurns slides={slides} />

      <div className="hero-glow" aria-hidden="true" />

      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute top-1/3 left-1/4 w-[600px] h-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-500/8 blur-[120px]" />
        <div className="absolute top-1/2 right-1/4 w-[500px] h-[500px] -translate-y-1/2 rounded-full bg-ocean-400/10 blur-[100px]" />

        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(45,212,191,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(45,212,191,0.6) 1px, transparent 1px)",
            backgroundSize: "80px 80px",
          }}
        />

        <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-ocean-950 to-transparent" />
      </div>

      <div className="section-container relative z-10 pt-28 pb-20 lg:pt-36 lg:pb-28">
        <div className="max-w-4xl">
          <span
            className="section-eyebrow animate-fade-up"
            style={{ animationDelay: "0.05s", animationFillMode: "both" }}
          >
            Organization of Marine Science Professionals
          </span>

          <h1
            className="font-display text-5xl md:text-6xl lg:text-7xl font-semibold leading-[1.12] tracking-[-0.015em] text-white/95 animate-fade-up"
            style={{ animationDelay: "0.15s", animationFillMode: "both" }}
          >
            Advancing{" "}
            <span className="text-gradient-teal">Ocean Science</span>
            <br />
            One Professional
            <br />
            at a Time
          </h1>

          <p
            className="mt-6 text-slate-300/90 text-lg md:text-xl leading-8 max-w-2xl animate-fade-up"
            style={{ animationDelay: "0.28s", animationFillMode: "both" }}
          >
            OMSP connects marine science students and professionals across
            institutions, providing structured pathways to skills, careers, and
            community impact in ocean sustainability.
          </p>

          <div
            className="mt-10 flex flex-wrap items-center gap-4 animate-fade-up"
            style={{ animationDelay: "0.40s", animationFillMode: "both" }}
          >
            <Link href="/opportunities" className="btn-primary px-8 py-3.5 text-base">
              Explore Opportunities
            </Link>

            <Link href="/about" className="btn-ghost px-8 py-3.5 text-base">
              About OMSP
            </Link>
          </div>

          <div
            className="mt-14 flex flex-wrap items-center gap-8 animate-fade-up"
            style={{ animationDelay: "0.52s", animationFillMode: "both" }}
          >
            {[
              { value: "Year 1", label: "Structured Roadmap" },
              { value: "Virtual", label: "Global Community" },
              { value: "Free", label: "For Members" },
              { value: "Month 12", label: "Annual Conference" },
            ].map(({ value, label }) => (
              <div key={label} className="flex flex-col">
                <span className="font-display text-2xl font-semibold text-teal-300">
                  {value}
                </span>

                <span className="text-slate-400/90 text-xs mt-1 uppercase tracking-[0.16em] font-medium">
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        className="absolute right-0 top-1/2 -translate-y-1/2 w-[420px] h-[420px] opacity-10 pointer-events-none hidden xl:block"
        aria-hidden="true"
      >
        <svg viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg">
          {[0, 40, 80, 120, 160, 200].map((offset) => (
            <ellipse
              key={offset}
              cx="200"
              cy="200"
              rx={80 + offset}
              ry={40 + offset * 0.5}
              stroke="#2dd4bf"
              strokeWidth="1"
              transform={`rotate(${offset * 0.3} 200 200)`}
            />
          ))}
        </svg>
      </div>
    </section>
  );
}