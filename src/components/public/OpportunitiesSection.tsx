import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import OpportunityRows from "@/components/public/OpportunityRows";
import { createServerSupabaseClient } from "@/lib/supabase";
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
          <OpportunityRows forms={forms} />
        )}
      </div>
    </section>
  );
}
