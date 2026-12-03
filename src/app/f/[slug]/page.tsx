import { notFound } from "next/navigation";
import { createServerSupabaseClient, createAdminClient } from "@/lib/supabase";
import { isExpired, formatDate } from "@/lib/utils";
import PublicFormClient from "./PublicFormClient";
import type { FormWithFields } from "@/types";
import type { Metadata } from "next";

interface PageProps {
  params: { slug: string };
}

async function getForm(slug: string): Promise<FormWithFields | null> {
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("forms")
    .select("*, form_fields(*)")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) return null;

  data.form_fields = (data.form_fields ?? [])
    .filter((field: any) => field.is_active !== false)
    .sort((a: any, b: any) => a.field_order - b.field_order);

  return data as FormWithFields;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const form = await getForm(params.slug);

  if (!form) {
    return {
      title: "Form Not Found | OMSP",
    };
  }

  return {
    title: `${form.title} | OMSP`,
    description: form.description ?? `Apply via OMSP — ${form.title}`,
  };
}

export default async function PublicFormPage({ params }: PageProps) {
  const form = await getForm(params.slug);

  if (!form) notFound();

  const expired = isExpired(form.deadline);
  const notOpenYet = !!form.opens_at && new Date(form.opens_at) > new Date();

  let full = false;

  if (form.max_responses) {
    const { count } = await createAdminClient()
      .from("form_submissions")
      .select("id", { count: "exact", head: true })
      .eq("form_id", form.id);

    full = (count ?? 0) >= form.max_responses;
  }

  const closed = expired
    ? {
        title: "This form is now closed",
        message:
          "Thank you for your interest. This form is no longer accepting responses at this time.",
      }
    : notOpenYet
    ? {
        title: "This form has not opened yet",
        message: `Responses open on ${formatDate(form.opens_at as string)}. Please check back then.`,
      }
    : full
    ? {
        title: "This form is full",
        message:
          "It has reached its response limit and is no longer accepting responses.",
      }
    : null;

  return (
    <div className="min-h-screen bg-ocean-950 text-white">
      <header className="sticky top-0 z-30 border-b-2 border-sand-300/60 bg-ocean-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-4">
          <a
            href="/"
            className="font-display text-xl text-sand-300 transition-colors hover:text-white"
          >
            OMSP
          </a>

          <a
            href="/opportunities"
            className="font-mono text-xs uppercase tracking-[0.16em] text-slate-300 transition-colors hover:text-sand-300"
          >
            Opportunities
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-6 py-10 lg:py-14">
        <section className="mb-8 border border-ocean-600/80 border-t-[5px] border-t-sand-300 bg-ocean-800 p-6 sm:p-8">
          <p className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-sand-300">
            OMSP Application Portal
          </p>

          <h1 className="font-display text-3xl leading-tight text-white lg:text-5xl">
            {form.title}
          </h1>

          {form.description && (
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
              {form.description}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="border border-sand-300/50 bg-sand-300/10 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-sand-300">
              Professional Application
            </span>

            {form.deadline && (
              <span
                className={`border px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] ${
                  expired
                    ? "border-red-400/20 bg-red-500/10 text-red-300"
                    : "border-ocean-600 bg-ocean-900 text-slate-200"
                }`}
              >
                {expired
                  ? `Closed: ${formatDate(form.deadline)}`
                  : `Deadline: ${formatDate(form.deadline)}`}
              </span>
            )}
          </div>
        </section>

        {closed ? (
          <div className="border-2 border-dashed border-ocean-600 p-10 text-center sm:p-12">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center bg-red-500/10">
              <svg
                className="h-7 w-7 text-red-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.8}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z"
                />
              </svg>
            </div>

            <h2 className="mb-2 font-display text-2xl text-white">
              {closed.title}
            </h2>

            <p className="mx-auto max-w-md text-sm leading-relaxed text-slate-400">
              {closed.message}
            </p>

            <a
              href="/opportunities"
              className="btn-line mt-6"
            >
              View Other Opportunities
            </a>
          </div>
        ) : (
          <PublicFormClient form={form} />
        )}
      </main>

      <footer className="border-t border-ocean-800/40 py-6">
        <p className="text-center text-xs text-slate-600">
          Powered by OMSP &mdash; Organization of Marine Science Professionals
        </p>
      </footer>
    </div>
  );
}