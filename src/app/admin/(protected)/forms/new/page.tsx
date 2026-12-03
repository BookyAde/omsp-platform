import { PageHeader, BackLink } from "@/components/admin/ui";
import FormBuilder from "@/components/forms/FormBuilder";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Create Form" };

export default function NewFormPage() {
  return (
    <div>
      <PageHeader title="Create form" subtitle="Build a form by hand or let the AI draft one. Fields, steps and settings are all configurable." actions={<BackLink href="/admin/forms" label="All forms" />} />
      <FormBuilder />
    </div>
  );
}
