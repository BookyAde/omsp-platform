import type { Metadata } from "next";
import Image from "next/image";
import { createServerSupabaseClient } from "@/lib/supabase";
import PageHero from "@/components/public/PageHero";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";

export const metadata: Metadata = {
  title: "About OMSP",
  description:
    "Learn about the Organization of Marine Science Professionals — our story, mission, and the community we are building.",
};

const VALUES = [
  {
    title: "Integrity",
    body: "We uphold the highest standards of scientific and professional integrity in everything we do.",
  },
  {
    title: "Inclusion",
    body: "OMSP is for every marine science student regardless of institution, geography, or background.",
  },
  {
    title: "Impact",
    body: "We measure our success by the real change our members create in their communities and careers.",
  },
  {
    title: "Collaboration",
    body: "We believe ocean challenges are best solved by professionals who work together.",
  },
];

async function getTeamMembers() {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("team_members")
    .select("id, name, role, image_url")
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  if (error) {
    console.error("Error loading team members:", error.message);
    return [];
  }

  return data || [];
}

export default async function AboutPage() {
  const teamMembers = await getTeamMembers();

  return (
    <div>
      <PageHero
        eyebrow="Who we are"
        title="About the Organization of Marine Science Professionals"
        lede="OMSP is a professional community dedicated to empowering marine science students and early-career professionals through structured programs, meaningful networks, and community-driven impact."
      />

      <section className="relative bg-paper py-20 text-ink md:py-28">
        <WaveEdge color="#f3efe6" />

        <div className="section-container grid grid-cols-1 items-start gap-16 lg:grid-cols-12">
          <Reveal variant="from-left" className="lg:col-span-6">
            <span className="section-eyebrow !text-ink-soft">Our story</span>

            <h2 className="mt-4 font-display text-4xl leading-[1.1] md:text-5xl">
              Built by marine scientists, for marine scientists
            </h2>

            <div className="mt-8 space-y-5 text-base leading-8 text-ink/80">
              <p className="text-xl leading-9 text-ink">
                OMSP was born from a simple observation: marine science
                graduates are among the most passionate professionals in any
                field, yet they often enter the workforce without the
                networks, practical tools, or career guidance they need.
              </p>

              <p>
                We set out to change that. A structured organisation with a
                clear one-year roadmap, real programs, and a committed team.
                OMSP bridges the gap between academic training and
                professional readiness.
              </p>

              <p>
                From webinars and workshops to a virtual annual conference,
                everything we do is designed to give members a genuine
                competitive advantage and build a generation of connected,
                skilled, impact-driven ocean professionals.
              </p>
            </div>
          </Reveal>

          <div className="lg:col-span-6">
            <Reveal variant="rise" className="mb-6">
              <span className="section-eyebrow !text-ink-soft">What we stand for</span>
            </Reveal>

            <ol className="border-y-2 border-ink">
              {VALUES.map(({ title, body }, index) => (
                <Reveal
                  as="li"
                  key={title}
                  variant="from-right"
                  delay={index * 0.1}
                  className="border-b-2 border-ink last:border-b-0"
                >
                  <div className="grid grid-cols-12 gap-4 px-1 py-7">
                    <span className="col-span-2 font-mono text-sm text-sand-500">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="col-span-10">
                      <h3 className="font-display text-2xl">{title}</h3>

                      <p className="mt-2 text-sm leading-7 text-ink/80">
                        {body}
                      </p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="relative bg-ocean-900 py-20 md:py-28">
        <WaveEdge color="#041529" />

        <div className="section-container">
          <Reveal variant="rise" className="mb-14 max-w-2xl">
            <span className="section-eyebrow">Leadership</span>

            <h2 className="mt-4 font-display text-4xl leading-[1.08] text-white md:text-5xl">
              The team
            </h2>

            <p className="mt-5 text-lg leading-8 text-slate-200/90">
              OMSP is led by a dedicated team of marine science professionals
              and students.
            </p>
          </Reveal>

          {teamMembers.length === 0 ? (
            <Reveal variant="wipe">
              <div className="border-2 border-dashed border-ocean-600 p-10 text-center text-slate-300">
                Team members will appear here soon.
              </div>
            </Reveal>
          ) : (
            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
              {teamMembers.map((member, index) => (
                <Reveal
                  key={member.id}
                  variant="rise"
                  delay={Math.min(index % 4, 3) * 0.08}
                  className="lg:even:mt-10"
                >
                  <div className="group">
                    <div className="relative aspect-[4/5] overflow-hidden border-2 border-sand-300/70 bg-ocean-800 shadow-[6px_6px_0_0_rgba(232,196,138,0.25)] transition-all duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:shadow-[8px_8px_0_0_rgba(232,196,138,0.4)]">
                      {member.image_url ? (
                        <Image
                          src={member.image_url}
                          alt={member.name}
                          fill
                          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-display text-5xl text-sand-300/60">
                          {member.name.charAt(0)}
                        </div>
                      )}
                    </div>

                    <h3 className="mt-5 font-display text-xl text-white">
                      {member.name}
                    </h3>

                    <p className="mt-1 font-mono text-[11px] uppercase leading-snug tracking-[0.14em] text-sand-300">
                      {member.role}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
