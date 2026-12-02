-- ============================================================
-- OMSP Platform: Policy documents and consent records
-- Migration: 005_policies.sql
--
-- policy_documents holds every uploaded version of the Privacy Policy,
-- Cookie Policy and Terms of Use. The uploaded Word file is converted to
-- sanitised HTML on upload, so the public pages render it without a deploy.
-- Only one version per policy type can be published at a time; older
-- versions are archived and kept so we can show what a person agreed to.
-- ============================================================

CREATE TABLE IF NOT EXISTS policy_documents (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_type      TEXT NOT NULL CHECK (policy_type IN ('privacy', 'cookies', 'terms')),
  version          TEXT NOT NULL,
  effective_date   DATE NOT NULL DEFAULT CURRENT_DATE,
  content_html     TEXT NOT NULL,
  source_filename  TEXT,
  source_path      TEXT,
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at     TIMESTAMPTZ,
  created_by       UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (policy_type, version)
);

-- At most one published document per policy type.
CREATE UNIQUE INDEX IF NOT EXISTS policy_documents_one_published_idx
  ON policy_documents (policy_type)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS policy_documents_type_idx
  ON policy_documents (policy_type, created_at DESC);

ALTER TABLE policy_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published policies are public"
  ON policy_documents FOR SELECT USING (status = 'published');

CREATE POLICY "Admins manage policies"
  ON policy_documents FOR ALL USING (is_admin());

-- Publish a document and archive whatever was published before, atomically.
CREATE OR REPLACE FUNCTION publish_policy_document(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_type TEXT;
BEGIN
  SELECT policy_type INTO v_type FROM policy_documents WHERE id = p_id;

  IF v_type IS NULL THEN
    RAISE EXCEPTION 'Policy document not found';
  END IF;

  UPDATE policy_documents
     SET status = 'archived'
   WHERE policy_type = v_type
     AND status = 'published'
     AND id <> p_id;

  UPDATE policy_documents
     SET status = 'published',
         published_at = NOW()
   WHERE id = p_id;
END;
$$;

REVOKE ALL ON FUNCTION publish_policy_document(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION publish_policy_document(UUID) TO service_role;

-- Consent records on the places we collect personal data.
ALTER TABLE contacts
  ADD COLUMN IF NOT EXISTS consent_policy_id UUID REFERENCES policy_documents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS consented_at TIMESTAMPTZ;

ALTER TABLE form_submissions
  ADD COLUMN IF NOT EXISTS consent_policy_id UUID REFERENCES policy_documents(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS consented_at TIMESTAMPTZ;

-- Private bucket for the original uploaded Word files (admin/service role only).
INSERT INTO storage.buckets (id, name, public)
VALUES ('omsp-policies', 'omsp-policies', FALSE)
ON CONFLICT (id) DO NOTHING;
