import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/public/PageHero";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";

export const metadata: Metadata = {
  title: "Programs",
  description: "OMSP programs in GIS, ocean data analysis, career development, and community impact.",
};

const PROGRAMS = [
  {
    month: "Month 1",
    category: "Kickoff",
    title: "Career Pathways Webinar",
    description:
      "An in-depth webinar exploring diverse career options for marine science graduates. Industry professionals and academics share their journeys and answer your questions.",
    format: "Virtual Webinar",
    duration: "2 hours",
  },
  {
    month: "Month 3",
    category: "Skill Development",
    title: "GIS for Marine Applications",
    description:
      "Hands-on training in ArcGIS and QGIS for marine spatial analysis. Learn to map habitats, analyse coastal change, and produce publication-quality figures.",
    format: "Virtual Workshop",
    duration: "2 days",
  },
  {
    month: "Month 3",
    category: "Skill Development",
    title: "Ocean Data Analysis",
    description:
      "Practical data analysis using Python (pandas, matplotlib, xarray) and Excel for oceanographic and fisheries datasets. Track selection available.",
    format: "Virtual Workshop",
    duration: "2 days",
  },
  {
    month: "Month 6",
    category: "Career Exposure",
    title: "CV & LinkedIn Workshop",
    description:
      "Build a compelling academic and professional CV tailored to the marine science job market. Receive personalised feedback and LinkedIn optimisation tips.",
    format: "Virtual Workshop",
    duration: "3 hours",
  },
  {
    month: "Month 9",
    category: "Career Exposure",
    title: "Cover Letter, SOP & Cold Email Masterclass",
    description:
      "Learn to write persuasive cover letters, statements of purpose for postgraduate applications, and effective cold emails to researchers and employers.",
    format: "Virtual Workshop",
    duration: "3 hours",
  },
  {
    month: "Month 12",
    category: "Annual Conference",
    title: "OMSP Virtual Conference",
    description:
      "Our flagship annual event. Student presentations on marine science topics, networking sessions, keynote speakers, and a prize for the best presentation.",
    format: "Virtual Conference",
    duration: "Full day",
  },
];

// Programs that fall in the same month sit together under one month marker.
const GROUPS = PROGRAMS.reduce<{ month: string; items: typeof PROGRAMS }[]>(
  (groups, program) => {
    const last = groups[groups.length - 1];

    if (last && last.month === program.month) {
      last.items.push(program);
    } else {
      groups.push({ month: program.month, items: [program] });
    }

    return groups;
  },
  []
);

export default function ProgramsPage() {
  return (
    <div>
      <PageHero
        eyebrow="Training and development"
        title="OMSP programs"
        lede="A structured year-long curriculum covering technical skills, career readiness, and community leadership for marine science students and professionals."
      >
        <Link href="/opportunities" className="btn-sand">
          View open applications
        </Link>
      </PageHero>

      <section className="relative bg-paper py-20 text-ink md:py-28">
        <WaveEdge color="#f3efe6" />

        <div className="section-container">
          <Reveal variant="rise" className="mb-14 max-w-2xl">
            <span className="section-eyebrow !text-ink-soft">The year plan</span>
            <h2 className="mt-4 font-display text-4xl leading-[1.08] md:text-5xl">
              Twelve months, six milestones
            </h2>
          </Reveal>

          <div className="border-b-2 border-ink">
            {GROUPS.map((group, index) => (
              <Reveal
                key={group.month}
                variant="from-left"
                delay={Math.min(index, 2) * 0.05}
                className="border-t-2 border-ink"
              >
                <div className="grid grid-cols-1 gap-x-12 gap-y-6 py-10 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-ink-soft">
                      Month
                    </p>

                    <p className="font-display text-6xl leading-none md:text-7xl">
                      {group.month.replace("Month ", "")}
                    </p>
                  </div>

                  <div className="space-y-10 md:col-span-9">
                    {group.items.map((prog, itemIndex) => (
                      <article
                        key={prog.title}
                        className={
                          itemIndex > 0 ? "border-t border-ink/20 pt-10" : ""
                        }
                      >
                        <span className="inline-block border-2 border-ink bg-sand-300 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em]">
                          {prog.category}
                        </span>

                        <h3 className="mt-4 font-display text-3xl leading-snug">
                          {prog.title}
                        </h3>

                        <p className="mt-3 max-w-2xl text-base leading-8 text-ink/80">
                          {prog.description}
                        </p>

                        <p className="mt-4 font-mono text-xs text-ink-soft">
                          {prog.format} &middot; {prog.duration}
                        </p>
                      </article>
                    ))}
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="relative bg-ocean-900 py-20 md:py-24">
        <WaveEdge color="#041529" />

        <div className="section-container">
          <Reveal variant="wipe">
            <div className="flex flex-col items-start justify-between gap-8 border-2 border-dashed border-ocean-600 p-8 sm:flex-row sm:items-center lg:p-10">
              <div>
                <span className="section-eyebrow">Coming in year 2</span>

                <h2 className="font-display text-3xl text-white">
                  Expanding the curriculum
                </h2>

                <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
                  Secondary school outreach, coastal field trips, internship
                  guidance, academic discussion forums, early-career speaker
                  engagements, and beach awareness campaigns.
                </p>
              </div>

              <Link href="/contact" className="btn-line flex-shrink-0">
                Stay in touch
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
