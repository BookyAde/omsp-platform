// src/app/api/ai/review/route.ts
//
// POST { submissionId }  runs a new AI review and saves it as the newest one.
// GET  ?submissionId=    returns every saved review for that submission, newest first.

import { createAdminClient } from "@/lib/supabase";
import { requireAdmin } from "@/lib/server-utils";
import {
  buildReviewContext,
  runReview,
  saveReview,
  sortReviewsNewestFirst,
} from "@/lib/ai-review";

export const maxDuration = 60;

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  let submissionId = "";

  try {
    const body = await request.json();
    submissionId = String(body?.submissionId ?? "").trim();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!submissionId) {
    return Response.json({ error: "submissionId is required" }, { status: 400 });
  }

  const admin = createAdminClient();

  try {
    const ctx = await buildReviewContext(admin, submissionId);

    if (!ctx) {
      return Response.json({ error: "Submission not found." }, { status: 404 });
    }

    const run = await runReview(admin, ctx);
    const saved = await saveReview(admin, submissionId, run);

    return Response.json({ success: true, review: saved });
  } catch (error: any) {
    console.error("AI Review Error:", error);

    // Nothing is saved when the AI fails, so a retry starts clean.
    return Response.json(
      { error: "The AI could not finish this review. Nothing was saved. Please try again in a moment." },
      { status: 502 }
    );
  }
}

export async function GET(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  const submissionId = new URL(request.url).searchParams.get("submissionId");

  if (!submissionId) {
    return Response.json({ error: "submissionId is required" }, { status: 400 });
  }

  const { data, error } = await createAdminClient()
    .from("submission_reviews")
    .select("*")
    .eq("submission_id", submissionId);

  if (error) {
    return Response.json({ error: "Could not load reviews." }, { status: 500 });
  }

  return Response.json({ reviews: sortReviewsNewestFirst(data ?? []) });
}
