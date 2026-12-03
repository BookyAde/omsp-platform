import { notFound } from "next/navigation";
import { createServerSupabaseClient, createAdminClient } from "@/lib/supabase";
import { isExpired, formatDate } from "@/lib/utils";
import PublicFormClient from "./PublicFormClient";
import FormPageShell from "@/components/forms/FormPageShell";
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
    <FormPageShell form={form}>
      {closed ? (
          <div className="ft-surface p-10 text-center sm:p-12">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-500/15">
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

            <h2 className="ft-text mb-2 font-display text-2xl">
              {closed.title}
            </h2>

            <p className="ft-muted mx-auto max-w-md text-sm leading-relaxed">
              {closed.message}
            </p>

            <a
              href="/opportunities"
              className="ft-btn-line mt-6"
            >
              View Other Opportunities
            </a>
          </div>
        ) : (
          <PublicFormClient form={form} />
        )}
    </FormPageShell>
  );
}
