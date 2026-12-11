# DMS CRM — Stage 1 (Supabase login + customer records)

Arabic RTL starter for DMS Clinic. This stage adds:
- Supabase email/password sign-in (accounts are provisioned in Supabase Auth by the administrator).
- Profile/role lookup from `public.profiles`.
- Dashboard counts from the signed-in user's permitted customer rows.
- Customer listing, search, add, and status updates.
- Activity log entries for customer creation and status changes.
- Branch and employee assignment selectors for admins.
- Client-side duplicate phone check, plus a SQL migration for a database-enforced unique index.

## Required environment variables
Set these as **Build variables** in Cloudflare Pages for Production (and Previews if needed):

- `NEXT_PUBLIC_SUPABASE_URL` — the Supabase Project URL, e.g. `https://PROJECT.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — the Supabase Publishable key (`sb_publishable_...`) or legacy anon key.

Never put a `sb_secret_...` or `service_role` key in a `NEXT_PUBLIC_` variable or browser code.

## Database compatibility
This application expects the tables/columns in the supplied `DMS-CRM-Database.sql`:
`profiles`, `branches`, `customers`, `activities`, `follow_up_tasks`, `bookings`, `notifications`, and `branch_schedules`.

Run `supabase/unique-phone-migration.sql` in Supabase SQL Editor to enforce uniqueness of normalized phone numbers. If it reports duplicates, resolve those records before retrying.

## Build / deploy
This project uses Next.js static export (`output: 'export'`) and creates the `out/` directory. For Cloudflare Pages, use the Next.js static export-compatible build settings and publish `out`.

## Important limitations of this stage
- This is not yet a production-ready CRM. Follow-up automation, bookings workflow, employee administration, reports, push notifications, and scheduled background jobs are not implemented yet.
- Employee accounts should be created in Supabase Authentication by an administrator; do not add a service-role key to the frontend. The auth trigger in the database creates a default employee profile.
- Test admin/employee access with separate accounts before entering real patient/customer data. Review RLS policies and backups before production use.
- WhatsApp is not connected; no private conversations are imported.
