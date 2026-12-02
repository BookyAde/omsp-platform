-- ============================================================
-- OMSP Platform: Site settings (seasonal theme and future toggles)
-- Migration: 006_site_settings.sql
--
-- A small key/value table for admin-controlled site behaviour. The first
-- key is "seasonal_theme". Only admins can read or write it directly; the
-- public site reads it on the server with the service role.
-- ============================================================

CREATE TABLE IF NOT EXISTS site_settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by  UUID REFERENCES profiles(id) ON DELETE SET NULL
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage site settings"
  ON site_settings FOR ALL USING (is_admin());

INSERT INTO site_settings (key, value)
VALUES (
  'seasonal_theme',
  '{
    "theme": "christmas",
    "mode": "auto",
    "start_date": "12-01",
    "end_date": "01-05",
    "intensity": "festive",
    "greeting": "Merry Christmas and a joyful new year from all of us at OMSP."
  }'::jsonb
)
ON CONFLICT (key) DO NOTHING;
