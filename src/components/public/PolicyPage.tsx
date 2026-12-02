import Link from "next/link";
import PageHero from "@/components/public/PageHero";
import PolicyContent from "@/components/public/PolicyContent";
import WaveEdge from "@/components/ui/WaveEdge";
import { getPublishedPolicy } from "@/lib/policies";
import { POLICY_META, type PolicyType } from "@/lib/policy-meta";

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Shared server component for /privacy, /cookies and /terms.
 * Always reads the latest published version, so an upload in the admin
 * shows up without a redeploy.
 */
export default async function PolicyPage({ type }: { type: PolicyType }) {
  const meta = POLICY_META[type];
  const doc = await getPublishedPolicy(type);

  return (
    <div>
      <PageHero
        eyebrow="Legal"
        title={meta.label}
        lede={
          doc
            ? `Version ${doc.version}, effective ${formatDate(doc.effective_date)}`
            : meta.description
        }
      />

      <section className="relative bg-paper py-16 text-ink md:py-24">
        <WaveEdge color="#f3efe6" />

        <div className="section-container max-w-3xl">
          {doc ? (
            <PolicyContent doc={doc} className="policy-prose-paper" />
          ) : (
            <div className="border-2 border-dashed border-ink/30 p-10 text-center">
              <p className="text-ink">
                This document is being finalised and will be published here
                soon.
              </p>

              <p className="mt-2 text-sm text-ink-soft">
                Questions in the meantime? Email{" "}
                <a
                  href="mailto:support@omspglobal.org"
                  className="text-ink underline decoration-sand-500 decoration-2 underline-offset-4"
                >
                  support@omspglobal.org
                </a>
                .
              </p>

              <Link href="/" className="btn-line-ink mt-6">
                Back to home
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
