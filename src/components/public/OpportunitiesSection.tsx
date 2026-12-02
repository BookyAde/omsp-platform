import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import { createServerSupabaseClient } from "@/lib/supabase";
import { formatDate, isExpired } from "@/lib/utils";
import type { Form } from "@/types";

async function getFeaturedOpportunities(): Promise<Form[]> {
  try {
    const supabase = await createServerSupabaseClient();

    const { data } = await supabase
      .from("forms")
      .select("id, title, slug, description, deadline")
      .eq("status", "published")
      .eq("visibility", "public")
      .order("created_at", { ascending: false })
      .limit(3);

    return (data as Form[]) ?? [];
  } catch {
    return [];
  }
}

export default async function OpportunitiesSection() {
  const forms = await getFeaturedOpportunities();

  return (
    <section className="relative bg-paper py-24 text-ink md:py-32">
      <WaveEdge color="#f3efe6" />

      <div className="section-container">
        <Reveal
          variant="rise"
          className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"
        >
          <div>
            <span className="section-eyebrow !text-ink-soft">
              Open Applications
            </span>

            <h2 className="mt-4 font-display text-4xl leading-[1.08] text-ink md:text-6xl">
              Current opportunities
            </h2>

            <p className="mt-5 max-w-xl text-lg leading-8 text-ink/80">
              Apply for open programs, memberships, calls, and professional
              opportunities from the OMSP community.
            </p>
          </div>

          <Link
            href="/opportunities"
            className="self-start border-b-2 border-ink pb-1 text-sm font-semibold text-ink transition-colors hover:border-sand-500 hover:text-sand-500 sm:self-auto"
          >
            All opportunities
          </Link>
        </Reveal>

        {forms.length === 0 ? (
          <Reveal variant="wipe">
            <div className="border-2 border-dashed border-ink/30 p-12 text-center">
              <p className="text-ink">
                No open opportunities are available at this time.
              </p>
              <p className="mt-2 text-sm text-ink-soft">
                New announcements will appear here once they are published.
              </p>
            </div>
          </Reveal>
        ) : (
          <ul className="border-y-2 border-ink">
            {forms.map((form, index) => {
              const expired = isExpired(form.deadline);

              return (
                <Reveal
                  as="li"
                  key={form.id}
                  variant="from-left"
                  delay={index * 0.12}
                  className="border-b-2 border-ink last:border-b-0"
                >
                  <Link
                    href={`/f/${form.slug}`}
                    className={`group grid grid-cols-1 items-center gap-4 px-2 py-7 transition-colors duration-200 hover:bg-ink hover:text-paper md:grid-cols-12 md:px-5 ${
                      expired ? "opacity-60" : ""
                    }`}
                  >
                    <div className="md:col-span-2">
                      <span
                        className={`inline-block border-2 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] ${
                          expired
                            ? "border-ink/40 text-ink-soft group-hover:border-paper/50 group-hover:text-paper/70"
                            : "border-ink bg-sand-300 text-ink group-hover:border-sand-300"
                        }`}
                      >
                        {expired ? "Closed" : "Open"}
                      </span>
                    </div>

                    <div className="md:col-span-7">
                      <h3 className="font-display text-2xl leading-snug md:text-3xl">
                        {form.title}
                      </h3>

                      {form.description && (
                        <p className="mt-2 line-clamp-2 text-sm leading-7 text-ink/75 group-hover:text-paper/80">
                          {form.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-4 md:col-span-3 md:justify-end">
                      {form.deadline && (
                        <span className="font-mono text-xs text-ink-soft group-hover:text-sand-300">
                          {expired
                            ? "Closed"
                            : `Deadline ${formatDate(form.deadline, {
                                month: "short",
                                day: "numeric",
                              })}`}
                        </span>
                      )}

                      {!expired && (
                        <span
                          aria-hidden="true"
                          className="text-2xl transition-transform duration-200 group-hover:translate-x-1.5"
                        >
                          &rarr;
                        </span>
                      )}
                    </div>
                  </Link>
                </Reveal>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
