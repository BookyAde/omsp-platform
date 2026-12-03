import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server-utils";

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  const supabase = await createServerSupabaseClient();

  const now = new Date().toISOString();
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const last30Days = new Date();
  last30Days.setDate(last30Days.getDate() - 30); // 30‑day trend

  // Parallel queries
  const [
    formsRes,
    submissionsRes,
    submissionsTrendRes,
    eventsRes,
    contactsRes,
    sponsorsRes,
    recentBroadcastsRes,
    recentCertificatesRes,
    recentSubsRes,
    recentContactsRes,
    submissionsByFormRes,
    pendingRes,
    closingRes,
  ] = await Promise.all([
    supabase.from("forms").select("status", { count: "exact" }),
    supabase.from("form_submissions").select("submitted_at", { count: "exact" }),
    supabase.from("form_submissions").select("submitted_at").gte("submitted_at", last30Days.toISOString()),
    supabase.from("events").select("event_date", { count: "exact" }),
    supabase.from("contacts").select("status", { count: "exact" }),
    supabase.from("sponsors").select("is_active", { count: "exact" }),
    supabase.from("email_broadcasts").select("id, subject, created_at").order("created_at", { ascending: false }).limit(5),
    supabase.from("certificates").select("id, certificate_id, recipient_name, created_at").order("created_at", { ascending: false }).limit(5),
    supabase.from("form_submissions").select("id, submitted_at, form:forms(title, slug)").order("submitted_at", { ascending: false }).limit(5),
    supabase.from("contacts").select("id, name, email, subject, status, submitted_at").order("submitted_at", { ascending: false }).limit(5),
    supabase.from("form_submissions").select("form_id, form:forms(title)").not("form_id", "is", null),
    supabase.from("form_submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase
      .from("forms")
      .select("id, title, deadline")
      .eq("status", "published")
      .gte("deadline", now)
      .lte("deadline", new Date(Date.now() + 7 * 86400000).toISOString())
      .order("deadline", { ascending: true })
      .limit(5),
  ]);

  // Stats
  const stats = {
    total_forms: formsRes.count ?? 0,
    published_forms: formsRes.data?.filter((f: any) => f.status === "published").length ?? 0,
    total_submissions: submissionsRes.count ?? 0,
    submissions_this_month: submissionsRes.data?.filter((s: any) => s.submitted_at >= monthStart).length ?? 0,
    total_events: eventsRes.count ?? 0,
    upcoming_events: eventsRes.data?.filter((e: any) => e.event_date >= now).length ?? 0,
    unread_contacts: contactsRes.data?.filter((c: any) => c.status === "unread").length ?? 0,
    active_sponsors: sponsorsRes.data?.filter((s: any) => s.is_active === true).length ?? 0,
  };

  // Chart data (last 30 days)
  const trendMap = new Map<string, number>();
  (submissionsTrendRes.data ?? []).forEach((sub: any) => {
    const date = new Date(sub.submitted_at).toISOString().split("T")[0];
    trendMap.set(date, (trendMap.get(date) || 0) + 1);
  });
  const chartData: { date: string; count: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().split("T")[0];
    chartData.push({ date: key, count: trendMap.get(key) || 0 });
  }

  // Submissions per form (for bar chart)
  const formCounts: Record<string, { title: string; count: number }> = {};
  (submissionsByFormRes.data ?? []).forEach((sub: any) => {
    const id = sub.form_id;
    const title = sub.form?.title || "Unknown Form";
    if (!formCounts[id]) formCounts[id] = { title, count: 0 };
    formCounts[id].count++;
  });
  const submissionsByForm = Object.values(formCounts).sort((a, b) => b.count - a.count);

  // Activity feed
  const activities = [
    ...(recentBroadcastsRes.data ?? []).map((b: any) => ({
      type: "broadcast",
      title: b.subject,
      subtitle: "Broadcast email sent",
      at: b.created_at,
      link: `/admin/broadcasts/${b.id}`,
    })),
    ...(recentCertificatesRes.data ?? []).map((c: any) => ({
      type: "certificate",
      title: `Certificate for ${c.recipient_name}`,
      subtitle: c.certificate_id,
      at: c.created_at,
      link: `/admin/certificates/${c.id}`,
    })),
    ...(recentSubsRes.data ?? []).map((s: any) => ({
      type: "submission",
      title: s.form?.title || "Form submission",
      subtitle: "New submission",
      at: s.submitted_at,
      link: `/admin/submissions`,
    })),
    ...(recentContactsRes.data ?? []).map((c: any) => ({
      type: "contact",
      title: c.name,
      subtitle: c.subject,
      at: c.submitted_at,
      link: `/admin/contacts`,
    })),
  ].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 8);

  const attention = {
    pending_submissions: pendingRes.count ?? 0,
    unread_contacts: stats.unread_contacts,
    closing_forms: (closingRes.data ?? []).map((f: any) => ({
      id: f.id,
      title: f.title,
      deadline: f.deadline,
    })),
  };

  return NextResponse.json({
    attention,
    stats,
    chartData,
    activities,
    submissionsByForm,
  });
}