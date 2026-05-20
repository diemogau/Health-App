-- ============================================
-- Health OS - Initial Database Schema
-- Migration: 001_initial_schema.sql
-- ============================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- ENUMS
-- ============================================

-- Blood type classification
CREATE TYPE blood_type AS ENUM ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown');

-- Biological sex / gender identity
CREATE TYPE sex_type AS ENUM ('male', 'female', 'other', 'prefer_not_to_say');

-- Physical activity level
CREATE TYPE activity_level AS ENUM ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'athlete');

-- Family relationship to the account owner
CREATE TYPE relation_type AS ENUM ('self', 'child', 'partner', 'parent', 'sibling', 'other');

-- Category of a medical event
CREATE TYPE event_type AS ENUM (
  'illness', 'surgery', 'hospitalization', 'vaccine', 'sports_injury',
  'medication', 'allergy', 'accident', 'lab_result', 'pregnancy',
  'pediatric_checkup', 'dental', 'other'
);

-- Severity of a medical event
CREATE TYPE severity_type AS ENUM ('mild', 'moderate', 'severe', 'critical');

-- Lifecycle status of a medication
CREATE TYPE medication_status AS ENUM ('active', 'completed', 'suspended', 'as_needed');

-- Type of reminder notification
CREATE TYPE reminder_type AS ENUM ('medication', 'vaccine', 'checkup', 'lab', 'custom');

-- How often a reminder repeats
CREATE TYPE reminder_frequency AS ENUM ('once', 'daily', 'weekly', 'monthly', 'custom');

-- Alcohol consumption frequency
CREATE TYPE alcohol_consumption AS ENUM ('none', 'occasional', 'moderate', 'heavy');

-- Lab indicator result status relative to reference range
CREATE TYPE indicator_status AS ENUM ('normal', 'low', 'high', 'critical');

-- Trend direction for a lab indicator over time
CREATE TYPE trend_type AS ENUM ('up', 'down', 'stable');

-- File attachment MIME category
CREATE TYPE attachment_type AS ENUM ('pdf', 'image', 'audio', 'other');

-- Role in an AI chat message
CREATE TYPE message_role AS ENUM ('user', 'assistant');

-- ============================================
-- FUNCTION: update updated_at column
-- ============================================

-- Automatically sets updated_at to the current timestamp on every UPDATE.
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- ============================================
-- TABLE: users (extends auth.users)
-- ============================================

-- Application-level user profile that mirrors auth.users.
-- One row per authenticated user; the id must match the Supabase Auth UID.
CREATE TABLE users (
  -- Primary key, must match auth.users.id
  id                 UUID        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  -- User's email address (kept in sync with auth.users)
  email              TEXT        NOT NULL UNIQUE,
  -- Display name
  full_name          TEXT,
  -- URL to the user's avatar image
  avatar_url         TEXT,
  -- Push notification device token for mobile alerts
  notification_token TEXT,
  -- Arbitrary user preferences stored as JSON (theme, language, etc.)
  preferences        JSONB       NOT NULL DEFAULT '{}',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  users                    IS 'Application user profiles extending Supabase Auth.';
COMMENT ON COLUMN users.id                 IS 'Matches auth.users.id; cascades on auth user deletion.';
COMMENT ON COLUMN users.notification_token IS 'FCM/APNs token for push notifications.';
COMMENT ON COLUMN users.preferences        IS 'JSON blob for app-level preferences (theme, locale, etc.).';

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own data"   ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own data" ON users FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own data" ON users FOR INSERT WITH CHECK (auth.uid() = id);

-- ============================================
-- TABLE: family_profiles
-- ============================================

-- Each user can have multiple family profiles (self, children, partner, etc.).
-- All health data hangs off a profile rather than directly off a user.
CREATE TABLE family_profiles (
  id                      UUID           PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Owning user account
  user_id                 UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Legal / full name of the person
  full_name               TEXT           NOT NULL,
  -- Optional nickname shown in the UI
  nickname                TEXT,
  -- URL to the profile's avatar image
  avatar_url              TEXT,
  date_of_birth           DATE,
  sex                     sex_type       NOT NULL DEFAULT 'prefer_not_to_say',
  blood_type              blood_type     NOT NULL DEFAULT 'Unknown',
  -- Relationship of this person to the account owner
  relation_type           relation_type  NOT NULL DEFAULT 'other',
  -- Body weight in kilograms
  weight_kg               DECIMAL(5,2),
  -- Height in centimetres
  height_cm               DECIMAL(5,2),
  -- Known allergies (free-text array)
  allergies               TEXT[]         NOT NULL DEFAULT '{}',
  -- Chronic / long-term conditions (free-text array)
  chronic_conditions      TEXT[]         NOT NULL DEFAULT '{}',
  -- Medications taken regularly (free-text array for quick reference)
  frequent_medications    TEXT[]         NOT NULL DEFAULT '{}',
  emergency_contact_name  TEXT,
  emergency_contact_phone TEXT,
  activity_level          activity_level          DEFAULT 'sedentary',
  is_smoker               BOOLEAN                 DEFAULT FALSE,
  alcohol_consumption     alcohol_consumption     DEFAULT 'none',
  -- Free-form additional notes
  notes                   TEXT,
  -- TRUE for the profile that represents the account owner themselves
  is_primary              BOOLEAN                 DEFAULT FALSE,
  created_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  family_profiles                   IS 'Health profiles for the account owner and their family members.';
COMMENT ON COLUMN family_profiles.is_primary        IS 'Marks the profile belonging to the account owner.';
COMMENT ON COLUMN family_profiles.allergies         IS 'Array of known allergen strings.';
COMMENT ON COLUMN family_profiles.chronic_conditions IS 'Array of chronic/ongoing condition labels.';

CREATE INDEX idx_family_profiles_user_id ON family_profiles(user_id);

CREATE TRIGGER update_family_profiles_updated_at
  BEFORE UPDATE ON family_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE family_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own profiles" ON family_profiles FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: medical_events
-- ============================================

-- Timeline entries for health-related events (illnesses, surgeries, vaccines, etc.).
-- Each event belongs to a specific family profile.
CREATE TABLE medical_events (
  id             UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- The family member this event belongs to
  profile_id     UUID          NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  -- Owning user (denormalised for simpler RLS)
  user_id        UUID          NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_type     event_type    NOT NULL DEFAULT 'other',
  -- Short descriptive title of the event
  title          TEXT          NOT NULL,
  -- Date the event started / occurred
  date           DATE          NOT NULL,
  -- Date the event ended (NULL if ongoing or single-day)
  end_date       DATE,
  -- Symptoms reported at the time (free-text array)
  symptoms       TEXT[]        NOT NULL DEFAULT '{}',
  -- Diagnosis provided by a clinician
  diagnosis      TEXT,
  doctor_name    TEXT,
  hospital_name  TEXT,
  -- Medications prescribed/taken during this event
  medications    TEXT[]        NOT NULL DEFAULT '{}',
  notes          TEXT,
  severity       severity_type,
  -- Date scheduled for a follow-up appointment
  follow_up_date DATE,
  is_ongoing     BOOLEAN                DEFAULT FALSE,
  -- User-defined tags for search/filter
  tags           TEXT[]        NOT NULL DEFAULT '{}',
  created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  medical_events             IS 'Health timeline events for a family profile.';
COMMENT ON COLUMN medical_events.is_ongoing  IS 'TRUE when the event has no known end date.';
COMMENT ON COLUMN medical_events.tags        IS 'User-defined labels for filtering/searching events.';

CREATE INDEX idx_medical_events_profile_id  ON medical_events(profile_id);
CREATE INDEX idx_medical_events_user_id     ON medical_events(user_id);
CREATE INDEX idx_medical_events_date        ON medical_events(date DESC);
CREATE INDEX idx_medical_events_event_type  ON medical_events(event_type);

CREATE TRIGGER update_medical_events_updated_at
  BEFORE UPDATE ON medical_events
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE medical_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own events" ON medical_events FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: attachments
-- ============================================

-- Files (PDFs, images, audio) uploaded by users and linked to events or profiles.
-- The actual binary lives in Supabase Storage; this table stores metadata.
CREATE TABLE attachments (
  id             UUID            PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Owning user account
  user_id        UUID            NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Optional link to a medical event
  event_id       UUID            REFERENCES medical_events(id) ON DELETE CASCADE,
  -- Optional link to a family profile (for profile-level documents)
  profile_id     UUID            REFERENCES family_profiles(id) ON DELETE CASCADE,
  -- Original file name
  name           TEXT            NOT NULL,
  type           attachment_type NOT NULL DEFAULT 'other',
  -- Supabase Storage public or signed URL
  url            TEXT            NOT NULL,
  -- File size in bytes (for UI display and quota management)
  size_bytes     INTEGER,
  -- OCR / transcript text extracted from the file by AI processing
  extracted_text TEXT,
  created_at     TIMESTAMPTZ     NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  attachments                IS 'File attachment metadata; binaries stored in Supabase Storage.';
COMMENT ON COLUMN attachments.url            IS 'Supabase Storage URL (public or signed).';
COMMENT ON COLUMN attachments.extracted_text IS 'AI-extracted text content (OCR for images/PDFs, transcript for audio).';

CREATE INDEX idx_attachments_event_id   ON attachments(event_id);
CREATE INDEX idx_attachments_profile_id ON attachments(profile_id);
CREATE INDEX idx_attachments_user_id    ON attachments(user_id);

ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own attachments" ON attachments FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: medications
-- ============================================

-- Prescriptions and over-the-counter medications tracked per family profile.
CREATE TABLE medications (
  id            UUID               PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- The family member taking this medication
  profile_id    UUID               NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  -- Owning user (denormalised for simpler RLS)
  user_id       UUID               NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Brand or common name of the drug
  name          TEXT               NOT NULL,
  -- INN / generic drug name
  generic_name  TEXT,
  -- Dosage per administration (e.g. "500 mg", "1 tablet")
  dose          TEXT,
  -- How often taken (e.g. "twice daily", "every 8 hours")
  frequency     TEXT,
  start_date    DATE,
  -- NULL means indefinitely ongoing
  end_date      DATE,
  status        medication_status  NOT NULL DEFAULT 'active',
  -- Prescribing clinician
  prescribed_by TEXT,
  -- Clinical reason / indication for this medication
  reason        TEXT,
  -- Known or reported adverse effects
  side_effects  TEXT[]             NOT NULL DEFAULT '{}',
  notes         TEXT,
  created_at    TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ        NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  medications              IS 'Medications and prescriptions tracked per family profile.';
COMMENT ON COLUMN medications.dose         IS 'Amount per single administration (e.g. "500 mg").';
COMMENT ON COLUMN medications.frequency    IS 'Dosing schedule description (e.g. "twice daily").';
COMMENT ON COLUMN medications.side_effects IS 'Array of reported adverse effects.';

CREATE INDEX idx_medications_profile_id ON medications(profile_id);
CREATE INDEX idx_medications_user_id    ON medications(user_id);
CREATE INDEX idx_medications_status     ON medications(status);

CREATE TRIGGER update_medications_updated_at
  BEFORE UPDATE ON medications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE medications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own medications" ON medications FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: lab_results
-- ============================================

-- Lab test result records, each potentially containing multiple indicators.
CREATE TABLE lab_results (
  id             UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- The family member this result belongs to
  profile_id     UUID        NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  -- Owning user (denormalised for simpler RLS)
  user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Name or type of the test (e.g. "Complete Blood Count")
  test_name      TEXT        NOT NULL,
  -- Date the sample was collected / test performed
  date           DATE        NOT NULL,
  lab_name       TEXT,
  -- Requesting / reviewing clinician
  doctor_name    TEXT,
  -- Raw report text (from manual entry or OCR)
  raw_text       TEXT,
  -- URL to the scanned result document in Supabase Storage
  attachment_url TEXT,
  notes          TEXT,
  -- AI-generated plain-language summary of the results
  ai_summary     TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  lab_results            IS 'Lab test results for a family profile.';
COMMENT ON COLUMN lab_results.raw_text   IS 'Original report text; used as input for AI processing.';
COMMENT ON COLUMN lab_results.ai_summary IS 'Plain-language AI interpretation of the lab results.';

CREATE INDEX idx_lab_results_profile_id ON lab_results(profile_id);
CREATE INDEX idx_lab_results_user_id    ON lab_results(user_id);
CREATE INDEX idx_lab_results_date       ON lab_results(date DESC);

CREATE TRIGGER update_lab_results_updated_at
  BEFORE UPDATE ON lab_results
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE lab_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own lab results" ON lab_results FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: lab_indicators
-- ============================================

-- Individual measured values extracted from a lab result (e.g. Hemoglobin, Glucose).
CREATE TABLE lab_indicators (
  id              UUID             PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Parent lab result
  lab_result_id   UUID             NOT NULL REFERENCES lab_results(id) ON DELETE CASCADE,
  -- Family member (denormalised for efficient trend queries)
  profile_id      UUID             NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  -- Indicator name (e.g. "Hemoglobin", "Glucose", "LDL")
  name            TEXT             NOT NULL,
  -- Numeric measured value
  value           DECIMAL(12,4)    NOT NULL,
  -- Measurement unit (e.g. "g/dL", "mmol/L")
  unit            TEXT             NOT NULL,
  -- Lower bound of the reference (normal) range
  reference_min   DECIMAL(12,4),
  -- Upper bound of the reference (normal) range
  reference_max   DECIMAL(12,4),
  -- Interpretation relative to reference range
  status          indicator_status NOT NULL DEFAULT 'normal',
  -- Change direction compared to previous measurement
  trend           trend_type,
  -- Date this individual measurement was taken
  date            DATE             NOT NULL,
  created_at      TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  lab_indicators               IS 'Individual measured values within a lab result.';
COMMENT ON COLUMN lab_indicators.value         IS 'Numeric result value for this indicator.';
COMMENT ON COLUMN lab_indicators.reference_min IS 'Lower bound of the laboratory reference range.';
COMMENT ON COLUMN lab_indicators.reference_max IS 'Upper bound of the laboratory reference range.';
COMMENT ON COLUMN lab_indicators.trend         IS 'Direction of change vs. the previous measurement of the same indicator.';

CREATE INDEX idx_lab_indicators_lab_result_id ON lab_indicators(lab_result_id);
CREATE INDEX idx_lab_indicators_profile_id    ON lab_indicators(profile_id);
CREATE INDEX idx_lab_indicators_name          ON lab_indicators(name);

ALTER TABLE lab_indicators ENABLE ROW LEVEL SECURITY;

-- Access is derived from the parent lab_result ownership
CREATE POLICY "Users can manage own lab indicators" ON lab_indicators
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM lab_results lr
      WHERE lr.id = lab_result_id AND lr.user_id = auth.uid()
    )
  );

-- ============================================
-- TABLE: vaccines
-- ============================================

-- Vaccination records per family profile.
CREATE TABLE vaccines (
  id              UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- The family member who received the vaccine
  profile_id      UUID        NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  -- Owning user (denormalised for simpler RLS)
  user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Vaccine name / trade name (e.g. "MMR", "COVID-19 Pfizer")
  name            TEXT        NOT NULL,
  -- Date this dose was administered
  date_applied    DATE,
  -- Scheduled date for the next dose or booster
  next_dose_date  DATE,
  -- Vial / lot number for traceability
  batch_number    TEXT,
  -- Healthcare professional or facility that administered the vaccine
  administered_by TEXT,
  -- Clinic, hospital, or pharmacy where administered
  location        TEXT,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  vaccines                 IS 'Vaccination history per family profile.';
COMMENT ON COLUMN vaccines.batch_number    IS 'Lot/batch number for pharmacovigilance traceability.';
COMMENT ON COLUMN vaccines.next_dose_date  IS 'Scheduled date for the next booster or follow-up dose.';

CREATE INDEX idx_vaccines_profile_id ON vaccines(profile_id);
CREATE INDEX idx_vaccines_user_id    ON vaccines(user_id);

ALTER TABLE vaccines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own vaccines" ON vaccines FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: reminders
-- ============================================

-- Scheduled health reminders (medication doses, appointments, etc.).
CREATE TABLE reminders (
  id            UUID               PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Owning user who will receive the notification
  user_id       UUID               NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Family member this reminder relates to
  profile_id    UUID               NOT NULL REFERENCES family_profiles(id) ON DELETE CASCADE,
  type          reminder_type      NOT NULL DEFAULT 'custom',
  -- Short notification title
  title         TEXT               NOT NULL,
  -- Optional longer description shown in the notification body
  description   TEXT,
  -- When the first (or only) reminder should fire
  scheduled_at  TIMESTAMPTZ        NOT NULL,
  frequency     reminder_frequency NOT NULL DEFAULT 'once',
  -- FALSE to pause without deleting
  is_active     BOOLEAN                     DEFAULT TRUE,
  -- Optional link to a specific medication record
  medication_id UUID               REFERENCES medications(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ        NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  reminders               IS 'Scheduled push notification reminders for health events.';
COMMENT ON COLUMN reminders.scheduled_at  IS 'Timestamp for the first (or only) notification delivery.';
COMMENT ON COLUMN reminders.is_active     IS 'Set FALSE to pause recurring reminders without deletion.';
COMMENT ON COLUMN reminders.medication_id IS 'Links reminder to a medication record when type = medication.';

CREATE INDEX idx_reminders_user_id      ON reminders(user_id);
CREATE INDEX idx_reminders_profile_id   ON reminders(profile_id);
CREATE INDEX idx_reminders_scheduled_at ON reminders(scheduled_at);

ALTER TABLE reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own reminders" ON reminders FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: chat_sessions
-- ============================================

-- AI chat conversation sessions. Each session belongs to a user and optionally
-- scoped to a specific family profile for context-aware responses.
CREATE TABLE chat_sessions (
  id         UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Owning user
  user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- Optional profile context for the AI conversation
  profile_id UUID        REFERENCES family_profiles(id) ON DELETE SET NULL,
  -- Auto-generated or user-edited conversation title
  title      TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  chat_sessions           IS 'AI chat conversation sessions.';
COMMENT ON COLUMN chat_sessions.profile_id IS 'When set, the AI uses this profile as health context.';
COMMENT ON COLUMN chat_sessions.title      IS 'Display title; auto-generated from first message if not set.';

CREATE INDEX idx_chat_sessions_user_id ON chat_sessions(user_id);

CREATE TRIGGER update_chat_sessions_updated_at
  BEFORE UPDATE ON chat_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own chat sessions" ON chat_sessions FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- TABLE: ai_messages
-- ============================================

-- Individual messages within a chat session, storing both user prompts
-- and AI assistant responses.
CREATE TABLE ai_messages (
  id         UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- Parent conversation session
  session_id UUID         NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  -- Owning user (denormalised for simpler RLS)
  user_id    UUID         NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  -- 'user' for prompts, 'assistant' for AI responses
  role       message_role NOT NULL,
  -- Full message text
  content    TEXT         NOT NULL,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE  ai_messages           IS 'Individual messages within an AI chat session.';
COMMENT ON COLUMN ai_messages.role      IS 'user = human prompt; assistant = AI response.';
COMMENT ON COLUMN ai_messages.content   IS 'Full message body in plain text or markdown.';

CREATE INDEX idx_ai_messages_session_id ON ai_messages(session_id);
CREATE INDEX idx_ai_messages_user_id    ON ai_messages(user_id);

ALTER TABLE ai_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own messages" ON ai_messages FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- STORAGE BUCKETS (run in Supabase dashboard or via CLI)
-- ============================================
-- Private bucket for medical documents (PDFs, images, audio).
-- INSERT INTO storage.buckets (id, name, public) VALUES ('medical-attachments', 'medical-attachments', false);

-- Public bucket for profile / avatar images.
-- INSERT INTO storage.buckets (id, name, public) VALUES ('profile-avatars', 'profile-avatars', true);
