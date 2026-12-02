import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { Sponsor } from "@/types";

async function getActiveSponsors(): Promise<Sponsor[]> {
  try {
    const supabase = await createServerSupabaseClient();

    const { data } = await supabase
      .from("sponsors")
      .select("id, name, logo_url, website_url")
      .eq("is_active", true)
      .order("tier", { ascending: true });

    return (data as Sponsor[]) ?? [];
  } catch {
    return [];
  }
}

const VALUE_PROPS = [
  {
    title: "Talent Pipeline",
    body: "Access a curated pool of trained, career-ready marine science graduates and early-career professionals.",
  },
  {
    title: "Brand Visibility",
    body: "Reach a focused audience of marine science students, academics, and institutions across Africa and beyond.",
  },
  {
    title: "Ocean Impact",
    body: "Align your organisation with credible ocean sustainability work and community-led conservation initiatives.",
  },
  {
    title: "Strategic Positioning",
    body: "Position your brand as a champion of the next generation of ocean scientists at a pivotal moment for marine conservation.",
  },
];

export default async function SponsorsSection() {
  const sponsors = await getActiveSponsors();

  return (
    <section className="relative bg-ocean-900 py-24 md:py-28">
      <WaveEdge color="#041529" />

      <div className="section-container">
        <Reveal variant="wipe" className="mb-16">
          <div className="bg-sand-300 text-ink">
            <div className="flex flex-col items-start justify-between gap-10 px-8 py-14 lg:flex-row lg:items-center lg:px-14 lg:py-16">
              <div className="max-w-xl">
                <span className="mb-3 block font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-ink-soft">
                  Partner With Us
                </span>

                <h2 className="font-display text-4xl leading-[1.08] text-ink lg:text-5xl">
                  Invest in the future
                  <br />
                  of ocean science
                </h2>

                <p className="mt-5 max-w-lg text-base leading-7 text-ink/85">
                  OMSP is building the next generation of marine science
                  professionals. Partner with us and place your organisation at
                  the centre of that mission.
                </p>
              </div>

              <Link
                href="/partners"
                className="inline-flex flex-shrink-0 items-center justify-center bg-ink px-8 py-3.5 text-base font-semibold text-paper shadow-[5px_5px_0_0_rgba(11,37,64,0.35)] transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[8px_8px_0_0_rgba(11,37,64,0.35)]"
              >
                Become a Partner
              </Link>
            </div>
          </div>
        </Reveal>

        <div className="mb-16 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {VALUE_PROPS.map((prop, index) => (
            <Reveal key={prop.title} variant="rise" delay={index * 0.1}>
              <div className="border-t-[3px] border-sand-300 pt-5">
                <span className="font-mono text-xs text-sand-300">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <h3 className="mt-3 font-display text-xl leading-snug text-white">
                  {prop.title}
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-200/90">
                  {prop.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>

        {sponsors.length > 0 && (
          <div>
            <p className="mb-8 text-center font-mono text-[11px] uppercase tracking-[0.22em] text-slate-500">
              Our Partners
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              {sponsors.map((sponsor) => (
                <a
                  key={sponsor.id}
                  href={sponsor.website_url ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-w-[170px] items-center justify-center border-2 border-sand-300/60 bg-paper px-8 py-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-sand-300"
                  title={sponsor.name}
                >
                  {sponsor.logo_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={sponsor.logo_url}
                      alt={sponsor.name}
                      className="h-8 object-contain"
                    />
                  ) : (
                    <span className="text-sm font-semibold text-ink">
                      {sponsor.name}
                    </span>
                  )}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}