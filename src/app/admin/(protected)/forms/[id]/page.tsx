"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import FormBuilder from "@/components/forms/FormBuilder";
import { PageHeader, BackLink } from "@/components/admin/ui";

export default function EditFormPage() {
  const params = useParams();
  const router = useRouter();
  const formId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [initialData, setInitialData] = useState<any>(null);

  useEffect(() => {
    async function loadForm() {
      try {
        setLoading(true);

        const res = await fetch(`/api/forms/${formId}`, {
          cache: "no-store",
        });

        if (!res.ok) {
          router.push("/admin/forms");
          return;
        }

        const data = await res.json();

        const form = data.form ?? data;
        const rawFields = data.fields ?? data.form_fields ?? form.fields ?? [];

        const mappedFields = Array.isArray(rawFields)
          ? rawFields.map((field: any, index: number) => ({
              id: field.id,
              label: field.label ?? "",
              field_type: field.field_type,
              placeholder: field.placeholder ?? null,
              required: Boolean(field.required),
              options: field.options ?? null,
              field_order: field.field_order ?? index,
              is_active: field.is_active ?? true,
              step: field.step ?? "General",
              accepted_types: field.accepted_types ?? [],
              max_size_mb: field.max_size_mb ?? 5,
              help_text: field.help_text ?? null,
              min_length: field.min_length ?? null,
              max_length: field.max_length ?? null,
            }))
          : [];

        const builtInitialData = {
          id: form.id,
          title: form.title ?? "",
          slug: form.slug ?? "",
          description: form.description ?? "",
          status: form.status ?? "draft",
          visibility: form.visibility ?? "public",
          requires_review: form.requires_review ?? false,
          form_mode: form.form_mode ?? "single_page",
          generate_qr: form.generate_qr ?? false,
          deadline: form.deadline ?? null,
          theme: form.theme ?? "classic",
          review_guidance: form.review_guidance ?? null,
          steps: form.steps ?? [],
          opens_at: form.opens_at ?? null,
          max_responses: form.max_responses ?? null,
          success_title: form.success_title ?? null,
          success_message: form.success_message ?? null,
          redirect_url: form.redirect_url ?? null,
          fields: mappedFields,

          // ✅ Email settings
          approval_email_enabled: form.approval_email_enabled ?? true,
          approval_email_subject: form.approval_email_subject ?? null,
          approval_email_message: form.approval_email_message ?? null,
          rejection_email_enabled: form.rejection_email_enabled ?? true,
          rejection_email_subject: form.rejection_email_subject ?? null,
          rejection_email_message: form.rejection_email_message ?? null,
        };

        setInitialData(builtInitialData);
      } catch (error) {
        console.error("Failed to load form:", error);
        router.push("/admin/forms");
      } finally {
        setLoading(false);
      }
    }

    if (formId) {
      loadForm();
    }
  }, [formId, router]);

  if (loading) {
    return (
      <div className="glass-card p-12 flex justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-teal-500/30 border-t-teal-500 animate-spin" />
      </div>
    );
  }

  if (!initialData) {
    return (
      <div className="glass-card p-8">
        <p className="text-slate-400">Form not found.</p>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Edit form" subtitle="Update details, fields, steps and settings." actions={<BackLink href="/admin/forms" label="All forms" />} />

      <FormBuilder initialData={initialData} />
    </div>
  );
}