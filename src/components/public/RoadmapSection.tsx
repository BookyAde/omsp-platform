import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { ROADMAP_MILESTONES } from "@/lib/constants";

// Each column starts a little higher than the last: the plan climbs like a tide.
const CLIMB = [
  "lg:mt-24",
  "lg:mt-[4.5rem]",
  "lg:mt-12",
  "lg:mt-6",
  "lg:mt-0",
];

export default function RoadmapSection() {
  return (
    <section className="relative bg-ocean-950 py-24 md:py-32">
      <WaveEdge color="#020f1e" />

      <div className="section-container">
        <Reveal variant="rise" className="mb-16 max-w-2xl">
          <span className="section-eyebrow">Year 1 Plan</span>

          <h2 className="mt-4 font-display text-4xl leading-[1.08] text-white md:text-6xl">
            The OMSP roadmap
          </h2>

          <p className="mt-6 text-lg leading-8 text-slate-200/90">
            A structured twelve-month journey from community launch to annual
            conference, with clear milestones for learning, engagement, and
            professional growth.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {ROADMAP_MILESTONES.map((milestone, idx) => (
            <Reveal
              key={milestone.month}
              variant="rise"
              delay={idx * 0.1}
              className={CLIMB[idx] ?? "lg:mt-0"}
            >
              <div className="h-full border-l-[3px] border-sand-300/70 pl-5">
                <span className="block font-display text-5xl leading-none text-ocean-600">
                  {String(idx + 1).padStart(2, "0")}
                </span>

                <span className="mt-4 block font-mono text-xs uppercase tracking-[0.16em] text-sand-300">
                  {milestone.month}
                </span>

                <h3 className="mt-2 font-display text-xl leading-snug text-white">
                  {milestone.title}
                </h3>

                <ul className="mt-4 space-y-2.5">
                  {milestone.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-sm leading-6 text-slate-200/90"
                    >
                      <span
                        className="mt-[0.7rem] h-px w-3 flex-shrink-0 bg-sand-300"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal variant="wipe" className="mt-20">
          <div className="border border-dashed border-sand-300/50 bg-ocean-900 p-6 md:p-8">
            <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
              <div>
                <span className="mb-2 block font-mono text-xs uppercase tracking-[0.16em] text-sand-300">
                  Year 2 and Beyond
                </span>

                <h3 className="font-display text-2xl text-white">
                  Expanding our reach
                </h3>

                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200/90">
                  Campus representatives, secondary school outreach, coastal
                  field trips, internship guidance, and a growing network of
                  early-career speakers.
                </p>
              </div>

              <span className="inline-flex flex-shrink-0 items-center border border-sand-300/60 px-5 py-2.5 text-sm font-medium text-sand-200">
                Coming soon
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
