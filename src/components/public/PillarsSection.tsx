import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";

const PILLARS = [
  {
    number: "01",
    title: "Student Engagement",
    description:
      "Building an active and connected community of marine science students through webinars, discussions, and collaborative initiatives across institutions.",
  },
  {
    number: "02",
    title: "Skill Development",
    description:
      "Structured training in GIS for marine applications, ocean data analysis, Python, and other technical competencies relevant to modern marine industries.",
  },
  {
    number: "03",
    title: "Career Exposure",
    description:
      "Connecting members with mentors, professionals, and employers through workshops, networking sessions, and speaker engagements.",
  },
  {
    number: "04",
    title: "Community Impact",
    description:
      "Driving meaningful change through sustainability initiatives, outreach programs, coastal awareness campaigns, and conservation projects.",
  },
];

// Alternate cards sit lower, so the row reads like a line of waves.
const OFFSETS = ["lg:mt-0", "lg:mt-14", "lg:mt-0", "lg:mt-14"];

export default function PillarsSection() {
  return (
    <section className="relative bg-ocean-900 py-24 md:py-32">
      <WaveEdge color="#041529" />

      <div className="section-container">
        <Reveal variant="rise" className="mb-14 max-w-2xl">
          <span className="section-eyebrow">What We Do</span>

          <h2 className="mt-4 font-display text-4xl leading-[1.08] text-white md:text-6xl">
            Four pillars of{" "}
            <span className="text-gradient-teal">professional growth</span>
          </h2>

          <p className="mt-6 text-lg leading-8 text-slate-200/90">
            Every OMSP initiative is built around these interconnected
            pillars, each designed to support the growth of well-rounded and
            impactful marine science professionals.
          </p>
        </Reveal>

        <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:pb-14">
          {PILLARS.map((pillar, index) => (
            <Reveal
              key={pillar.number}
              variant="wipe"
              delay={index * 0.14}
              className={OFFSETS[index]}
            >
              <article className="group h-full border border-ocean-600/80 border-t-[4px] border-t-sand-300 bg-ocean-800 p-7 pt-6 transition-colors duration-300 hover:bg-ocean-700 md:p-8 md:pt-7">
                <span className="numeral-outline block font-display text-7xl leading-none">
                  {pillar.number}
                </span>

                <h3 className="mt-8 font-display text-2xl leading-tight text-white">
                  {pillar.title}
                </h3>

                <p className="mt-4 text-[15px] leading-7 text-slate-200/90">
                  {pillar.description}
                </p>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
