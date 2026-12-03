import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import {
  requireAdmin,
  badRequest,
  serverError,
  validationMessage,
} from "@/lib/server-utils";
import { formSchema } from "@/lib/validations";

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  const admin = createAdminClient();

  const { data, error } = await admin
    .from("forms")
    .select("*, form_fields(*)")
    .order("created_at", { ascending: false });

  if (error) return serverError(error.message);

  const sorted = (data ?? []).map((form: any) => ({
    ...form,
    form_fields: (form.form_fields ?? []).sort(
      (a: any, b: any) => a.field_order - b.field_order
    ),
  }));

  return NextResponse.json(sorted);
}

export async function POST(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const parsed = formSchema.safeParse(body);

  if (!parsed.success) {
    return badRequest(validationMessage(parsed.error), parsed.error.flatten());
  }

  const { fields = [], ...formData } = parsed.data;
  const admin = createAdminClient();

  const { data: existing } = await admin
    .from("forms")
    .select("id")
    .eq("slug", formData.slug)
    .maybeSingle();

  if (existing) {
    return badRequest("A form with this slug already exists.");
  }

  const { createServerSupabaseClient } = await import("@/lib/supabase");
  const supabase = await createServerSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return serverError("Unable to identify admin user.");
  }

  const { data: form, error: formErr } = await admin
    .from("forms")
    .insert({
      ...formData,
      form_mode: formData.form_mode ?? "single_page",
      opens_at: formData.opens_at || null,
      deadline: formData.deadline || null,
      max_responses: formData.max_responses ?? null,
      success_title: formData.success_title?.trim() || null,
      success_message: formData.success_message?.trim() || null,
      redirect_url: formData.redirect_url?.trim() || null,

      approval_email_enabled: formData.approval_email_enabled ?? true,
      approval_email_subject: formData.approval_email_subject ?? null,
      approval_email_message: formData.approval_email_message ?? null,

      rejection_email_enabled: formData.rejection_email_enabled ?? true,
      rejection_email_subject: formData.rejection_email_subject ?? null,
      rejection_email_message: formData.rejection_email_message ?? null,

      admin_notification_enabled:
        formData.admin_notification_enabled ?? true,
      admin_notification_subject:
        formData.admin_notification_subject ?? null,
      admin_notification_message:
        formData.admin_notification_message ?? null,

      created_by: user.id,
    })
    .select()
    .single();

  if (formErr) return serverError(formErr.message);

  if (fields.length > 0) {
    const fieldRows = fields.map((field, index) => ({
      form_id: form.id,
      label: field.label,
      field_type: field.field_type,
      placeholder: field.placeholder ?? null,
      required: field.required ?? false,
      options: field.options ?? null,
      field_order: index,
      is_active: true,
      step: field.step ?? "General",
      accepted_types: field.accepted_types ?? null,
      max_size_mb: field.max_size_mb ?? null,
      help_text: field.help_text ?? null,
      min_length: field.min_length ?? null,
      max_length: field.max_length ?? null,
    }));

    const { error: fieldsErr } = await admin
      .from("form_fields")
      .insert(fieldRows);

    if (fieldsErr) return serverError(fieldsErr.message);
  }

  return NextResponse.json(form, { status: 201 });
}