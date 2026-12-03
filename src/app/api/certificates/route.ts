import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { randomBytes } from "crypto";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server-utils";
import {
  buildCertificatePDFInput,
  generateCertificatePDFBlob,
} from "@/lib/certificates/pdf";

export const dynamic = "force-dynamic";

function getSiteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://www.omspglobal.org"
  );
}

function generateCertificateId() {
  const year = new Date().getFullYear();
  const random = randomBytes(5).toString("hex").toUpperCase().slice(0, 8);
  return `OMSP-CERT-${year}-${random}`;
}

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const supabase = createAdminClient();

    const { data, error } = await supabase
      .from("certificates")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error: any) {
    console.error("GET /api/certificates error:", error);

    return NextResponse.json(
      { error: error.message || "Failed to fetch certificates" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const supabase = createAdminClient();
    const body = await request.json();

    const certificateId = body.certificate_id || generateCertificateId();

    const verificationUrl = `${getSiteUrl()}/verify/${encodeURIComponent(
      certificateId
    )}`;

    const qrCodeDataUrl = await QRCode.toDataURL(verificationUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 300,
      color: {
        dark: "#0B2545",
        light: "#FFFFFF",
      },
    });

    const issueDate = body.issue_date || new Date().toISOString().slice(0, 10);

    const certificateTitle =
      body.certificate_title ||
      body.programme_title ||
      "Certificate of Recognition";

    if (!body.recipient_name) {
      return NextResponse.json(
        { error: "recipient_name is required" },
        { status: 400 }
      );
    }

    const designOverrides = body.design_overrides || {};

    let pdfUrl: string | null = body.pdf_url || null;

    let pdfBlob: Blob;
    try {
      pdfBlob = await generateCertificatePDFBlob(
        buildCertificatePDFInput({
          recipientName: body.recipient_name,
          certificateTitle,
          certificateId,
          issueDate,
          expiryDate: body.expiry_date || null,
          templateId: body.template_id,
          designOverrides,
          verificationUrl,
          qrCodeDataUrl,
          signatoryName: body.signatory_name,
          signatoryTitle: body.signatory_title,
        })
      );
    } catch (pdfError) {
      console.error("Certificate PDF generation error:", pdfError);

      return NextResponse.json(
        {
          error: "PDF generation failed",
          detail: pdfError instanceof Error ? pdfError.message : String(pdfError),
        },
        { status: 500 }
      );
    }

    // A storage failure is not fatal: the PDF can still be downloaded on demand
    // from /api/certificates/[id]/pdf. It only means no stored copy for emailing.
    const pdfPath = `certificates/${certificateId}.pdf`;

    const { error: uploadError } = await supabase.storage
      .from("certificates")
      .upload(pdfPath, pdfBlob, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      console.error("Certificate PDF upload error:", uploadError);
    } else {
      const { data: publicUrlData } = supabase.storage
        .from("certificates")
        .getPublicUrl(pdfPath);

      pdfUrl = publicUrlData.publicUrl;
    }

    const payload = {
      certificate_id: certificateId,
      certificate_title: certificateTitle,

      recipient_name: body.recipient_name,
      recipient_email: body.recipient_email || null,

      programme_title: body.programme_title || null,
      certificate_type: body.certificate_type || "general",

      issue_date: issueDate,
      expiry_date: body.expiry_date || null,
      status: body.status || "valid",

      form_id: body.form_id || null,
      submission_id: body.submission_id || null,

      template_id: body.template_id || "classic-maritime",
      design_overrides: designOverrides,

      verification_url: verificationUrl,
      qr_code_data_url: qrCodeDataUrl,

      pdf_url: pdfUrl,

      email_sent: false,
      email_sent_at: null,
    };

    const { data, error } = await supabase
      .from("certificates")
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;

    return NextResponse.json(data, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/certificates error:", error);

    return NextResponse.json(
      { error: error.message || "Failed to create certificate" },
      { status: 500 }
    );
  }
}