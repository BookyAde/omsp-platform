import Link from "next/link";
import PolicyContent from "@/components/public/PolicyContent";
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
    <div className="pt-24">
      <section className="py-16 bg-ocean-900">
        <div className="section-container max-w-4xl">
          <span className="section-eyebrow">Legal</span>

          <h1 className="font-display text-4xl md:text-5xl font-bold text-white leading-tight">
            {meta.label}
          </h1>

          {doc ? (
            <p className="mt-4 text-sm text-slate-400">
              Version {doc.version} · Effective {formatDate(doc.effective_date)}
            </p>
          ) : (
            <p className="mt-4 text-slate-300/90">{meta.description}</p>
          )}
        </div>
      </section>

      <section className="py-14 bg-ocean-950">
        <div className="section-container max-w-4xl">
          {doc ? (
            <PolicyContent doc={doc} />
          ) : (
            <div className="glass-card p-8 text-center">
              <p className="text-slate-300">
                This document is being finalised and will be published here
                soon.
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Questions in the meantime? Email{" "}
                <a
                  href="mailto:support@omspglobal.org"
                  className="text-teal-400 hover:text-teal-300"
                >
                  support@omspglobal.org
                </a>
                .
              </p>

              <Link href="/" className="btn-ghost mt-6 inline-flex px-6 py-2.5 text-sm">
                Back to home
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
