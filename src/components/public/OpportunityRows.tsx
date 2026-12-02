import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { formatDate, isExpired } from "@/lib/utils";
import type { Form } from "@/types";

/**
 * Ruled list of applications. Each row inverts to ink on hover.
 * Shared by the landing page and the Opportunities page.
 */
export default function OpportunityRows({ forms }: { forms: Form[] }) {
  return (
    <ul className="border-y-2 border-ink">
      {forms.map((form, index) => {
        const expired = isExpired(form.deadline);

        return (
          <Reveal
            as="li"
            key={form.id}
            variant="from-left"
            delay={Math.min(index, 4) * 0.1}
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
  );
}
