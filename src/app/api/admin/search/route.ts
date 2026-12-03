import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server-utils";

export const dynamic = "force-dynamic";

type Hit = { type: string; title: string; subtitle: string; href: string };

export async function GET(req: NextRequest) {
  const authError = await requireAdmin();
  if (authError) return authError;

  // Keep only characters that are safe inside a PostgREST filter.
  const q = (req.nextUrl.searchParams.get("q") ?? "").replace(/[^\p{L}\p{N}\s@.\-]/gu, "").trim().slice(0, 60);
  if (q.length < 2) return NextResponse.json({ hits: [] });

  const admin = createAdminClient();
  const like = `%${q}%`;

  const [forms, events, certs, contacts, gallery] = await Promise.all([
    admin.from("forms").select("id, title, status").ilike("title", like).limit(4),
    admin.from("events").select("id, title, event_date").ilike("title", like).limit(4),
    admin
      .from("certificates")
      .select("id, recipient_name, certificate_id, certificate_title")
      .or(`recipient_name.ilike.${like},certificate_id.ilike.${like},recipient_email.ilike.${like}`)
      .limit(5),
    admin
      .from("contacts")
      .select("id, name, subject, email")
      .or(`name.ilike.${like},subject.ilike.${like},email.ilike.${like}`)
      .limit(4),
    admin.from("gallery_items").select("id, title, category").ilike("title", like).limit(4),
  ]);

  const hits: Hit[] = [
    ...(forms.data ?? []).map((f: any) => ({ type: "Form", title: f.title, subtitle: f.status, href: `/admin/forms/${f.id}` })),
    ...(events.data ?? []).map((e: any) => ({
      type: "Event",
      title: e.title,
      subtitle: new Date(e.event_date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      href: `/admin/events/${e.id}`,
    })),
    ...(certs.data ?? []).map((c: any) => ({
      type: "Certificate",
      title: c.recipient_name,
      subtitle: `${c.certificate_id}${c.certificate_title ? " · " + c.certificate_title : ""}`,
      href: `/admin/certificates/${c.id}`,
    })),
    ...(contacts.data ?? []).map((c: any) => ({ type: "Message", title: c.name, subtitle: c.subject, href: "/admin/contacts" })),
    ...(gallery.data ?? []).map((g: any) => ({ type: "Gallery", title: g.title, subtitle: String(g.category).replace("_", " "), href: "/admin/gallery" })),
  ];

  return NextResponse.json({ hits });
}
