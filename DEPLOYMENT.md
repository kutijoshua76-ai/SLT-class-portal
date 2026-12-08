# Cloud Deployment Guide — Vercel + Supabase

## Step 1: Set Up Supabase (PostgreSQL + Cloud Storage)
1. Create a project at **supabase.com**.
2. Open **SQL Editor → New Query**.
3. Copy the entire contents of `supabase/migrations/001_initial_schema.sql` and click **Run**.
   - This creates all 6 tables (`official_students`, `admins`, `payment_submissions`, `lecture_announcements`, `portal_settings`, `audit_logs`), enables Row Level Security, seeds your official Moniepoint (`7062335627`, `₦1,020`) & EKSU settings, creates the private `payment-receipts` storage bucket, and installs `public.publish_due_lectures()`.
4. *(Optional exact 8:00 PM WAT Postgres cron)* In **Database → Extensions**, enable **`pg_cron`**, then run in SQL Editor:
   ```sql
   SELECT cron.schedule(
     'slt-geology-8pm-wat-lectures',
     '0 19 * * *',
     $$SELECT public.publish_due_lectures();$$
   );
   ```
5. Go to **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY`

---

## Step 2: Test Locally Against Supabase (Optional)
1. Paste your Supabase URL and Service Role Key into `.env.local` (your `JWT_SECRET` and `CRON_SECRET` are already pre-generated inside `.env.local`).
2. Restart `npm run dev` and open `http://localhost:3000/api/health` — confirm `"backendMode": "supabase"` and `"ok": true`.

---

## Step 3: Deploy to Vercel
1. Push this project folder to a GitHub repository.
2. Import the repository in **vercel.com → Add New Project**.
3. Under **Environment Variables**, add the values from `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `JWT_SECRET`
   - `CRON_SECRET`
   - *(Optional)* `GOVERNOR_INITIAL_PASSWORD` (if you don't set this, open **Governor** on the live site and set your password for `akinsurojujohnson54@gmail.com` on first visit).
4. Click **Deploy**.
   - `vercel.json` automatically configures the daily **8:00 PM WAT (`0 19 * * *` UTC)** cron job at `/api/cron/publish-lectures`.
5. After deploy finishes, visit `https://your-domain.vercel.app/api/health` to confirm `"backendMode": "supabase"` and `"ok": true`.
