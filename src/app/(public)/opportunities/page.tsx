import type { Metadata } from "next";
import { createServerSupabaseClient } from "@/lib/supabase";
import { isExpired } from "@/lib/utils";
import PageHero from "@/components/public/PageHero";
import OpportunityRows from "@/components/public/OpportunityRows";
import Reveal from "@/components/ui/Reveal";
import WaveEdge from "@/components/ui/WaveEdge";
import type { Form } from "@/types";

export const metadata: Metadata = {
  title: "Opportunities",
  description:
    "Browse open opportunities and applications from OMSP: programs, workshops, and more.",
};

export const revalidate = 300;

async function getForms(): Promise<Form[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data } = await supabase
      .from("forms")
      .select("*")
      .eq("status", "published")
      .eq("visibility", "public")
      .order("created_at", { ascending: false });
    return (data as Form[]) ?? [];
  } catch {
    return [];
  }
}

export default async function OpportunitiesPage() {
  const forms = await getForms();
  const active = forms.filter((f) => !isExpired(f.deadline));
  const closed = forms.filter((f) => isExpired(f.deadline));

  return (
    <div>
      <PageHero
        eyebrow="Applications"
        title="Opportunities"
        lede="Apply for OMSP programs, workshops, research opportunities, and more. All forms are free and open to members."
      />

      <section className="relative bg-paper py-20 text-ink md:py-28">
        <WaveEdge color="#f3efe6" />

        <div className="section-container">
          {active.length === 0 && closed.length === 0 ? (
            <Reveal variant="wipe">
              <div className="border-2 border-dashed border-ink/30 p-14 text-center">
                <p className="text-ink">No open opportunities at this time.</p>
                <p className="mt-2 text-sm text-ink-soft">
                  Follow us on LinkedIn to hear when new forms open.
                </p>
              </div>
            </Reveal>
          ) : (
            <div className="space-y-20">
              {active.length > 0 && (
                <div>
                  <Reveal variant="rise" className="mb-8">
                    <span className="section-eyebrow !text-ink-soft">
                      Apply now
                    </span>
                    <h2 className="mt-4 font-display text-4xl leading-[1.08] md:text-5xl">
                      Open now
                    </h2>
                  </Reveal>

                  <OpportunityRows forms={active} />
                </div>
              )}

              {closed.length > 0 && (
                <div>
                  <Reveal variant="rise" className="mb-8">
                    <span className="section-eyebrow !text-ink-soft">
                      Past calls
                    </span>
                    <h2 className="mt-4 font-display text-3xl leading-[1.08] text-ink/70 md:text-4xl">
                      Closed
                    </h2>
                  </Reveal>

                  <OpportunityRows forms={closed} />
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
