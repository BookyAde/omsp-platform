import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/public/PageHero";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { createServerSupabaseClient } from "@/lib/supabase";
import type { Sponsor } from "@/types";

export const metadata: Metadata = {
  title: "Partners & Sponsors",
  description:
    "Partner with OMSP to invest in the future of marine science. Access a talent pipeline, gain visibility, and align with ocean sustainability.",
};

export const revalidate = 3600;

const TIERS = [
  {
    name: "Platinum",
    rule: "#b8d4e8",
    price: "By discussion",
    perks: [
      "Headline sponsor recognition across all platforms",
      "Logo on all event materials and communications",
      "Dedicated speaker slot at the annual conference",
      "Access to member CV database",
      "Quarterly impact report",
      "Co-branded training sessions",
    ],
  },
  {
    name: "Gold",
    rule: "#e8c48a",
    price: "By discussion",
    perks: [
      "Logo on website and event materials",
      "Acknowledgement in communications",
      "Speaker opportunity at one event",
      "Access to member profiles",
      "Annual impact report",
    ],
  },
  {
    name: "Silver",
    rule: "#94a3b8",
    price: "By discussion",
    perks: [
      "Logo on website",
      "Acknowledgement in newsletters",
      "Mentions at OMSP events",
      "Annual impact summary",
    ],
  },
  {
    name: "Community Partner",
    rule: "#5eead4",
    price: "In-kind / flexible",
    perks: [
      "Logo on website partners page",
      "Acknowledgement at events",
      "Collaborative project opportunities",
    ],
  },
];

async function getSponsors(): Promise<Sponsor[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from("sponsors")
      .select("*")
      .eq("is_active", true)
      .order("tier");
    return (data as Sponsor[]) ?? [];
  } catch {
    return [];
  }
}

const WHY = [
  {
    stat: "Year 1",
    label: "Structured roadmap",
    body: "A clear twelve-month program with defined milestones and measurable outcomes.",
  },
  {
    stat: "Virtual",
    label: "Global reach",
    body: "All programs are delivered online, open to members across institutions and borders.",
  },
  {
    stat: "4",
    label: "Core pillars",
    body: "Student engagement, skill development, career exposure, and community impact.",
  },
  {
    stat: "Month 12",
    label: "Annual conference",
    body: "A virtual showcase event with student presentations and institutional recognition.",
  },
];

export default async function PartnersPage() {
  const sponsors = await getSponsors();

  return (
    <div>
      <PageHero
        eyebrow="Partnerships"
        title={
          <>
            Invest in the future{" "}
            <span className="text-gradient-teal">of ocean science</span>
          </>
        }
        lede="OMSP is building a generation of skilled, connected marine science professionals. Partner with us and place your organisation at the heart of that mission."
      >
        <Link href="/contact" className="btn-sand">
          Get in touch
        </Link>

        <a href="mailto:team@omspglobal.org" className="btn-line">
          team@omspglobal.org
        </a>
      </PageHero>

      <section className="relative bg-paper py-20 text-ink md:py-28">
        <WaveEdge color="#f3efe6" />

        <div className="section-container">
          <Reveal variant="rise" className="mb-14 max-w-2xl">
            <span className="section-eyebrow !text-ink-soft">Why OMSP</span>
            <h2 className="mt-4 font-display text-4xl leading-[1.08] md:text-5xl">
              Why partner with OMSP?
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {WHY.map((item, index) => (
              <Reveal key={item.label} variant="rise" delay={index * 0.1}>
                <div className="border-t-[3px] border-ink pt-5">
                  <p className="font-display text-5xl leading-none">
                    {item.stat}
                  </p>

                  <h3 className="mt-5 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-soft">
                    {item.label}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-ink/80">
                    {item.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="relative bg-ocean-900 py-20 md:py-28">
        <WaveEdge color="#041529" />

        <div className="section-container">
          <Reveal variant="rise" className="mb-14 max-w-2xl">
            <span className="section-eyebrow">Sponsorship</span>
            <h2 className="mt-4 font-display text-4xl leading-[1.08] text-white md:text-5xl">
              Partnership tiers
            </h2>
            <p className="mt-5 text-lg leading-8 text-slate-200/90">
              All partnerships are tailored to your organisation&apos;s goals.
              Contact us to discuss what works best.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {TIERS.map((tier, index) => (
              <Reveal
                key={tier.name}
                variant="wipe"
                delay={index * 0.12}
                className={index % 2 === 1 ? "lg:mt-12" : ""}
              >
                <article
                  className="flex h-full flex-col border border-ocean-600/80 border-t-[5px] bg-ocean-800 p-7"
                  style={{ borderTopColor: tier.rule }}
                >
                  <h3 className="font-display text-2xl text-white">
                    {tier.name}
                  </h3>

                  <p className="mt-1 font-mono text-xs text-slate-400">
                    {tier.price}
                  </p>

                  <ul className="mt-6 flex-1 space-y-3">
                    {tier.perks.map((perk) => (
                      <li
                        key={perk}
                        className="flex gap-3 text-sm leading-6 text-slate-200/90"
                      >
                        <span aria-hidden="true" className="text-sand-300">
                          &ndash;
                        </span>
                        {perk}
                      </li>
                    ))}
                  </ul>

                  <Link href="/contact" className="btn-line mt-8 !py-2.5 text-xs">
                    Enquire
                  </Link>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {sponsors.length > 0 && (
        <section className="relative bg-paper py-20 text-ink md:py-24">
          <WaveEdge color="#f3efe6" />

          <div className="section-container">
            <Reveal variant="rise" className="mb-10">
              <span className="section-eyebrow !text-ink-soft">
                Current partners
              </span>
            </Reveal>

            <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
              {sponsors.map((s, index) => (
                <Reveal key={s.id} variant="rise" delay={Math.min(index, 5) * 0.06}>
                  <a
                    href={s.website_url ?? "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-28 items-center justify-center border-2 border-ink bg-white p-4 transition-all duration-200 hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[5px_5px_0_0_#0b2540]"
                  >
                    {s.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={s.logo_url}
                        alt={s.name}
                        className="max-h-12 max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-center font-display text-lg text-ink">
                        {s.name}
                      </span>
                    )}
                  </a>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
