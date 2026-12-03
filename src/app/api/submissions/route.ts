import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin, badRequest, serverError } from "@/lib/server-utils";
import { sendEmail } from "@/lib/email";
import { buildEmailTemplate } from "@/lib/email-template";
import { TEAM_EMAIL } from "@/lib/emails";
import { getPublishedPrivacyPolicyId } from "@/lib/policies";

// Helper to get country from IP using ipapi.co (free, 1000 req/day)
// Helper to get country from IP using ip-api.com (free, 45 req/min)
async function getCountryFromIP(ip: string | null): Promise<string> {
  if (!ip || ip === '127.0.0.1' || ip === '::1') return 'Localhost';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`http://ip-api.com/json/${ip}?fields=country`, { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      return data.country || 'Unknown';
    }
  } catch {
    // fallback
  }
  return 'Unknown';
}

export async function GET(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const formId = searchParams.get("form_id");
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "200", 10), 500);

  const admin = createAdminClient();

  let query = admin
    .from("form_submissions")
    .select(`
      id,
      submitted_at,
      ip_address,
      country,
      form_id,
      form:forms(id, title, slug),
      values:form_submission_values(
        id,
        value,
        field:form_fields(id, label, field_type, field_order, is_active)
      )
    `)
    .order("submitted_at", { ascending: false })
    .limit(limit);

  if (formId) {
    query = query.eq("form_id", formId) as typeof query;
  }

  const { data, error } = await query;
  if (error) return serverError(error.message);

  const sorted = (data ?? []).map((sub: any) => ({
    ...sub,
    values: [...(sub.values ?? [])].sort(
      (a: any, b: any) =>
        (a.field?.field_order ?? 0) - (b.field?.field_order ?? 0)
    ),
  }));

  return NextResponse.json(sorted);
}

export async function POST(req: NextRequest) {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const { form_id, values, consent, hp, elapsed_ms } = body as any;

  // Bots fill every box, including the hidden one. Pretend it worked and store nothing.
  if (typeof hp === "string" && hp.trim() !== "") {
    return NextResponse.json({ success: true }, { status: 201 });
  }

  // A person cannot read and complete a form in under two seconds.
  if (typeof elapsed_ms === "number" && elapsed_ms < 2000) {
    return NextResponse.json(
      { message: "That was very quick. Please check your answers and try again." },
      { status: 429 }
    );
  }

  if (!form_id || typeof form_id !== "string") {
    return badRequest("form_id is required.");
  }

  if (!values || typeof values !== "object" || Array.isArray(values)) {
    return badRequest("values must be an object.");
  }

  if (Object.keys(values).length > 200) {
    return badRequest("Too many answers.");
  }

  for (const value of Object.values(values)) {
    if (typeof value === "string" && value.length > 20000) {
      return badRequest("One of the answers is too long.");
    }
  }

  if (consent !== true) {
    return NextResponse.json(
      {
        message:
          "Please confirm that you have read the Privacy Policy before submitting.",
      },
      { status: 422 }
    );
  }

  const admin = createAdminClient();

  const { data: form, error: formErr } = await admin
    .from("forms")
    .select("id, title, status, deadline, requires_review, opens_at, max_responses")
    .eq("id", form_id)
    .eq("status", "published")
    .single();

  if (formErr || !form) {
    return NextResponse.json(
      { message: "This form is not available or is not accepting submissions." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();

  if (form.deadline && form.deadline < now) {
    return NextResponse.json(
      {
        message:
          "This form is now closed. Thank you for your interest. It is no longer accepting responses.",
      },
      { status: 410 }
    );
  }

  if (form.opens_at && form.opens_at > now) {
    return NextResponse.json(
      { message: "This form has not opened yet. Please check back later." },
      { status: 403 }
    );
  }

  if (form.max_responses) {
    const { count } = await admin
      .from("form_submissions")
      .select("id", { count: "exact", head: true })
      .eq("form_id", form_id);

    if ((count ?? 0) >= form.max_responses) {
      return NextResponse.json(
        {
          message:
            "This form has reached its response limit and is no longer accepting responses.",
        },
        { status: 410 }
      );
    }
  }

  const { data: fields, error: fieldsErr } = await admin
    .from("form_fields")
    .select("id, label, required, field_type, min_length, max_length")
    .eq("form_id", form_id)
    .eq("is_active", true);

  if (fieldsErr) return serverError(fieldsErr.message);

  for (const field of fields ?? []) {
    if (field.field_type === "header") continue;

    const raw = values[field.id];
    const text = typeof raw === "string" ? raw.trim() : "";

    if (text) {
      if (field.min_length && text.length < field.min_length) {
        return NextResponse.json(
          { message: `"${field.label}" must be at least ${field.min_length} characters.` },
          { status: 422 }
        );
      }

      if (field.max_length && text.length > field.max_length) {
        return NextResponse.json(
          { message: `"${field.label}" must be at most ${field.max_length} characters.` },
          { status: 422 }
        );
      }

      if (field.field_type === "number" && !Number.isFinite(Number(text))) {
        return NextResponse.json(
          { message: `"${field.label}" must be a number.` },
          { status: 422 }
        );
      }

      if (field.field_type === "url" && !/^https?:\/\/\S+\.\S+/i.test(text)) {
        return NextResponse.json(
          { message: `"${field.label}" must be a full web link starting with http:// or https://.` },
          { status: 422 }
        );
      }
    }

    if (field.required) {
      const val = values[field.id];
      const isEmpty =
        !val || (typeof val === "string" && val.trim() === "");

      if (isEmpty) {
        return NextResponse.json(
          { message: `"${field.label}" is required.` },
          { status: 422 }
        );
      }
    }
  }

  // Prefer a real Email field; fall back to a label that mentions email.
  const emailField =
    fields?.find((f) => f.field_type === "email") ??
    fields?.find((f) => f.label.toLowerCase().includes("email"));

  const applicantEmail = emailField
    ? String(values[emailField.id] ?? "").trim().toLowerCase()
    : "";

  if (emailField && applicantEmail && applicantEmail.includes("@")) {
    const { data: existingSubmissions, error: duplicateErr } = await admin
      .from("form_submission_values")
      .select(`
        submission_id,
        submission:form_submissions!inner(id, form_id)
      `)
      .eq("field_id", emailField.id)
      .ilike("value", applicantEmail)
      .eq("submission.form_id", form_id)
      .limit(1);

    if (duplicateErr) {
      console.error("Duplicate check failed:", duplicateErr);
      return NextResponse.json(
        {
          message:
            "We could not verify your previous submission at the moment. Please try again.",
        },
        { status: 500 }
      );
    }

    if (existingSubmissions && existingSubmissions.length > 0) {
      return NextResponse.json(
        {
          message:
            "You have already submitted this form. Multiple responses are not allowed.",
        },
        { status: 409 }
      );
    }
  }

  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : null;

  // Simple rate limit: at most 5 submissions from one address in 10 minutes.
  if (ip) {
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { count: recent } = await admin
      .from("form_submissions")
      .select("id", { count: "exact", head: true })
      .eq("ip_address", ip)
      .gte("submitted_at", since);

    if ((recent ?? 0) >= 5) {
      return NextResponse.json(
        { message: "Too many submissions from your connection. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }
  }

  const country = await getCountryFromIP(ip);
  const initialStatus = form.requires_review ? "pending" : "approved";
  const consentPolicyId = await getPublishedPrivacyPolicyId();

  const { data: submission, error: subErr } = await admin
    .from("form_submissions")
    .insert({
      form_id,
      ip_address: ip,
      status: initialStatus,
      country,                     // <-- store country
      consent_policy_id: consentPolicyId,
      consented_at: now,
    })
    .select()
    .single();

  if (subErr) {
    // The database enforces the response limit, so two people at once cannot both get in.
    if (subErr.message.includes("FORM_FULL")) {
      return NextResponse.json(
        { message: "This form has reached its response limit and is no longer accepting responses." },
        { status: 410 }
      );
    }

    return serverError(subErr.message);
  }

  const knownFieldIds = new Set(
    (fields ?? []).filter((f) => f.field_type !== "header").map((f) => f.id)
  );

  const valueRows = Object.entries(values)
    .filter(([fieldId]) => knownFieldIds.has(fieldId))
    .map(([fieldId, value]) => ({
      submission_id: submission.id,
      field_id: fieldId,
      value:
        fieldId === emailField?.id
          ? String(value ?? "").trim().toLowerCase()
          : String(value ?? ""),
    }));

  if (valueRows.length > 0) {
    const { error: valErr } = await admin
      .from("form_submission_values")
      .insert(valueRows);

    if (valErr) {
      await admin.from("form_submissions").delete().eq("id", submission.id);
      return serverError(valErr.message);
    }
  }

  const signedUrls: Record<string, string> = {};

  for (const row of valueRows) {
    if (row.value && row.value.includes("forms/")) {
      const { data } = await admin.storage
        .from("form-uploads")
        .createSignedUrl(row.value, 60 * 60);

      if (data?.signedUrl) {
        signedUrls[row.value] = data.signedUrl;
      }
    }
  }

  const formattedValues = valueRows
    .map((row: any) => {
      const field = fields?.find((f) => f.id === row.field_id);
      const label = field?.label ?? "Field";

      if (row.value && row.value.includes("forms/")) {
        return `<p><strong>${label}:</strong><br/>
          <a href="${signedUrls[row.value]}" target="_blank">View file</a></p>`;
      }

      return `<p><strong>${label}:</strong> ${row.value}</p>`;
    })
    .join("");

  try {
    const adminHtml = buildEmailTemplate({
      subject: `New Submission — ${form.title}`,
      content: `
        <p>A new submission has been received.</p>
        <p><strong>Form:</strong> ${form.title}</p>
        <p><strong>Status:</strong> ${initialStatus}</p>
        <hr/>
        ${formattedValues}
      `,
    });

    await sendEmail({
      to: TEAM_EMAIL,
      subject: `New Submission — ${form.title}`,
      html: adminHtml,
      senderType: "team",
    });
  } catch (err) {
    console.error("Team email failed:", err);
  }

  if (applicantEmail && applicantEmail.includes("@")) {
    try {
      const html = buildEmailTemplate({
        subject: "Application Received",
        content: `
          <p>Hello,</p>
          <p>Your submission for <strong>${form.title}</strong> has been received.</p>
          <p>We will review it and get back to you.</p>
          <p>— OMSP Team</p>
        `,
      });

      await sendEmail({
        to: applicantEmail,
        subject: "Application Received",
        html,
        senderType: "team",
      });
    } catch (err) {
      console.error("Applicant email failed:", err);
    }
  }

  return NextResponse.json(
    {
      success: true,
      submission_id: submission.id,
      status: initialStatus,
    },
    { status: 201 }
  );
}