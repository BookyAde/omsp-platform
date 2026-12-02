import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";

const STATEMENTS = [
  {
    label: "Our Vision",
    body: "To build a strong, globally connected network of marine science students and professionals who are actively engaged in ocean sustainability and evidence-based community impact.",
  },
  {
    label: "Our Mission",
    body: "To provide marine science students and early-career professionals with structured pathways for skill development, career exposure, and meaningful community engagement.",
  },
];

export default function VisionSection() {
  return (
    <section className="relative bg-paper py-24 text-ink md:py-32">
      <WaveEdge color="#f3efe6" />

      <div className="section-container">
        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-7">
            <Reveal variant="rise">
              <span className="section-eyebrow !text-ink-soft">Our Purpose</span>

              <h2 className="mt-4 font-display text-4xl leading-[1.08] text-ink md:text-6xl">
                A network built on{" "}
                <span className="text-sand-500">science,</span> community, and
                impact
              </h2>
            </Reveal>

            <Reveal variant="rise" delay={0.12}>
              <p className="mt-8 max-w-xl text-lg leading-8 text-ink/85">
                OMSP was founded to bridge the gap between academic marine
                science and real-world professional practice. We exist to help
                marine science students access the networks, skills, and
                opportunities they need to grow with confidence.
              </p>

              <p className="mt-5 max-w-xl text-base leading-7 text-ink-soft">
                From career guidance to technical skill development, community
                initiatives, and institutional partnerships, OMSP is creating a
                practical space where marine science professionals can learn,
                connect, and contribute meaningfully.
              </p>
            </Reveal>
          </div>

          <div className="space-y-12 lg:col-span-5 lg:mt-28">
            {STATEMENTS.map((item, index) => (
              <Reveal
                key={item.label}
                variant="from-right"
                delay={0.1 + index * 0.15}
              >
                <div className="border-t-[3px] border-ink pt-5">
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-ink-soft">
                    {item.label}
                  </p>

                  <p className="mt-4 font-display text-2xl leading-snug text-ink">
                    {item.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
