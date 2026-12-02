/**
 * lib/policies.ts
 *
 * Server-side readers for policy documents (Privacy Policy, Cookie Policy,
 * Terms of Use). Client code should import from lib/policy-meta.ts instead.
 */

import { createAdminClient } from "@/lib/supabase";
import type { PolicyDocument, PolicyType } from "@/lib/policy-meta";

export * from "@/lib/policy-meta";

/** Latest published document for a policy type, or null if none is live. */
export async function getPublishedPolicy(
  type: PolicyType
): Promise<PolicyDocument | null> {
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("policy_documents")
    .select(
      "id, policy_type, version, effective_date, content_html, source_filename, status, published_at, created_at"
    )
    .eq("policy_type", type)
    .eq("status", "published")
    .maybeSingle();

  if (error) {
    console.error(`Failed to load ${type} policy:`, error.message);
    return null;
  }

  return (data as PolicyDocument | null) ?? null;
}

/** Id of the live Privacy Policy, recorded alongside consent. */
export async function getPublishedPrivacyPolicyId(): Promise<string | null> {
  const admin = createAdminClient();

  const { data } = await admin
    .from("policy_documents")
    .select("id")
    .eq("policy_type", "privacy")
    .eq("status", "published")
    .maybeSingle();

  return data?.id ?? null;
}
