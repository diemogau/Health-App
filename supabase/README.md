# Health OS — Supabase Setup

This directory contains the database migrations and configuration for the Health OS app backend, powered by [Supabase](https://supabase.com).

---

## Prerequisites

- [Supabase CLI](https://supabase.com/docs/guides/cli) v1.x or later
- A Supabase project (create one at https://app.supabase.com)
- Node.js 18+ (for the app itself)

---

## Environment Variables

Create a `.env` file at the project root (never commit this file):

```env
# Public Supabase project URL — safe to expose in client code
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co

# Public anon key — safe to expose in client code (protected by RLS)
EXPO_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>

# Service role key — SERVER / CI USE ONLY — never expose in client code
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
```

Both `SUPABASE_URL` and `SUPABASE_ANON_KEY` are available in your Supabase project under **Settings → API**.

---

## Connecting to Supabase

### Option A — Supabase CLI (recommended for local development)

1. Install the CLI:
   ```bash
   npm install -g supabase
   # or
   brew install supabase/tap/supabase
   ```

2. Log in:
   ```bash
   supabase login
   ```

3. Link to your remote project:
   ```bash
   supabase link --project-ref <project-ref>
   ```
   Your project ref is the string after `https://` in your Supabase project URL.

### Option B — Direct connection (psql / pgAdmin)

Connection string found in **Settings → Database → Connection string**:
```
postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres
```

---

## Running Migrations

### Push to remote (production / staging)

```bash
supabase db push
```

This applies all pending migrations in `supabase/migrations/` to your linked remote project.

### Local development with Docker

```bash
# Start a local Supabase stack (PostgreSQL + Auth + Storage + Studio)
supabase start

# Apply migrations to the local instance
supabase db reset        # wipe + re-apply from scratch
# or
supabase migration up    # apply only new migrations
```

The local Studio UI is available at http://localhost:54323 after `supabase start`.

### Manual execution via SQL editor

If you prefer to run the migration manually:

1. Open your Supabase project dashboard.
2. Go to **SQL Editor**.
3. Paste the contents of `migrations/001_initial_schema.sql`.
4. Click **Run**.

---

## Setting Up Storage Buckets

The app uses two Storage buckets. Create them once via the Supabase dashboard or the CLI.

### Option A — Supabase Dashboard

1. Go to **Storage** in your project sidebar.
2. Click **New bucket** and create:
   | Bucket name           | Public |
   |-----------------------|--------|
   | `medical-attachments` | No     |
   | `profile-avatars`     | Yes    |

### Option B — SQL Editor

```sql
-- Private bucket for medical documents (PDFs, images, audio)
INSERT INTO storage.buckets (id, name, public)
VALUES ('medical-attachments', 'medical-attachments', false);

-- Public bucket for profile / avatar photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('profile-avatars', 'profile-avatars', true);
```

### Option C — Supabase CLI (supabase/config.toml)

Add the following to `supabase/config.toml` so buckets are created automatically on `supabase start` / `supabase db reset`:

```toml
[storage.buckets.medical-attachments]
public = false

[storage.buckets.profile-avatars]
public = true
```

### Storage RLS policies

After creating the buckets, add Row Level Security policies so users can only access their own files. Run in the SQL Editor:

```sql
-- medical-attachments: users can read/write only their own objects
CREATE POLICY "Users can upload own attachments"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'medical-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can read own attachments"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'medical-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own attachments"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'medical-attachments' AND auth.uid()::text = (storage.foldername(name))[1]);

-- profile-avatars: public read, authenticated write to own folder
CREATE POLICY "Anyone can read avatars"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'profile-avatars');

CREATE POLICY "Users can upload own avatars"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'profile-avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
```

---

## Migration Files

| File | Description |
|------|-------------|
| `migrations/001_initial_schema.sql` | Full initial schema: enums, all 11 tables, indexes, RLS policies, `updated_at` triggers, and column comments. |

---

## Schema Overview

```
users
└── family_profiles
    ├── medical_events
    │   └── attachments
    ├── medications
    │   └── reminders (optional link)
    ├── lab_results
    │   └── lab_indicators
    ├── vaccines
    └── reminders
users
├── chat_sessions
│   └── ai_messages
└── attachments (also linked to events/profiles)
```

All tables enforce Row Level Security so users can only read and write their own data. The `lab_indicators` table derives access through a `EXISTS` subquery on `lab_results.user_id` since it has no direct `user_id` column.

---

## Useful CLI Commands

```bash
# View migration status
supabase migration list

# Create a new migration file
supabase migration new <migration_name>

# Generate a migration from schema diff (local vs remote)
supabase db diff --schema public -f <migration_name>

# Pull remote schema changes back to local
supabase db pull

# Open local Studio
supabase studio
```
