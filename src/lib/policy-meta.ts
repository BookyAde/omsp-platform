/**
 * lib/policy-meta.ts
 *
 * Client-safe types and labels for policy documents. Keep server-only
 * code (database access) in lib/policies.ts.
 */

export const POLICY_TYPES = ["privacy", "cookies", "terms"] as const;

export type PolicyType = (typeof POLICY_TYPES)[number];

export type PolicyStatus = "draft" | "published" | "archived";

export type PolicyDocument = {
  id: string;
  policy_type: PolicyType;
  version: string;
  effective_date: string;
  content_html: string;
  source_filename: string | null;
  status: PolicyStatus;
  published_at: string | null;
  created_at: string;
};

export const POLICY_META: Record<
  PolicyType,
  { label: string; path: string; description: string }
> = {
  privacy: {
    label: "Privacy Policy",
    path: "/privacy",
    description: "How OMSP collects, uses, stores and protects personal data.",
  },
  cookies: {
    label: "Cookie Policy",
    path: "/cookies",
    description: "The cookies and similar storage the site uses, and why.",
  },
  terms: {
    label: "Terms of Use",
    path: "/terms",
    description: "The rules for using the OMSP website and services.",
  },
};

export function isPolicyType(value: unknown): value is PolicyType {
  return (
    typeof value === "string" &&
    (POLICY_TYPES as readonly string[]).includes(value)
  );
}
