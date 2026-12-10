# Supabase setup
1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and fill in the project URL and anon key.
3. Run `supabase/schema.sql` in the Supabase SQL editor.
4. Create the initial admin user from Supabase Auth, then set that user's profile role to `admin`.
5. Invite employees through a controlled admin workflow before using real customer data.

Do not put a service-role key in browser code. Do not create shared employee passwords.
