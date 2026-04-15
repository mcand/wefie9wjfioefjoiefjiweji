# Supabase setup for Ledger

Follow these steps in the Supabase dashboard, then add the keys to your app.

---

## Step 1: Create a project

1. Go to [supabase.com](https://supabase.com) and sign in.
2. Click **New project**.
3. Choose an organization, **name** the project (e.g. `ledger`), set a **database password** (save it somewhere safe), pick a **region** close to your users.
4. Click **Create new project** and wait until the project finishes provisioning.

---

## Step 2: Create the `expenses` table and RLS

1. In the left sidebar, open **SQL Editor**.
2. Click **New query**.
3. Paste the full contents of:

   `supabase/migrations/20260415120000_expenses.sql`

4. Click **Run** (or press the shortcut shown in the editor).
5. You should see **Success**. If you see an error, copy the message and fix (e.g. policy already exists — drop old policies or adjust names).

This creates:

- Table `public.expenses` with `user_id` → `auth.users`
- **Row Level Security** so each user only sees their own rows

---

## Step 3: Get API keys for the app

1. Go to **Project Settings** (gear icon) → **API**.
2. Under **Project URL**, copy **URL** → use as `NEXT_PUBLIC_SUPABASE_URL`.
3. Under **Project API keys**, copy the **`anon` `public`** key → use as `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

Never put the **service_role** key in the browser or in `NEXT_PUBLIC_*` variables.

---

## Step 4: Auth settings (email + password)

1. Go to **Authentication** → **Providers**.
2. Ensure **Email** is enabled (it is by default).
3. For development, you may want to relax confirmations:
   - **Authentication** → **Providers** → **Email** → consider disabling **Confirm email** while testing (re-enable for production), **or** keep it on and use the confirmation link.

---

## Step 5: Redirect URLs (production + local)

So magic links and OAuth redirects work with Next.js:

1. Go to **Authentication** → **URL Configuration**.
2. **Site URL**: your production site, e.g. `https://your-app.vercel.app`
3. **Redirect URLs**: add:
   - `http://localhost:3000/auth/callback`
   - `https://your-app.vercel.app/auth/callback`

Save.

---

## Step 6: Environment variables in your repo

Create `dandi/.env.local` (or set the same in **Vercel → Project → Settings → Environment Variables**):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

Restart `yarn dev` after changing env files.

If these variables are **missing**, Ledger keeps working in **local-only** mode (localStorage).

---

## Step 7: Verify in the app

1. Run the app and open the dashboard.
2. In the sidebar (desktop) or under the header (mobile), use **Create account** / **Sign in**.
3. Add an expense — it should appear in Supabase:
   - **Table Editor** → `expenses` — you should see rows with your `user_id`.

**First sign-in:** if you already had local-only data, the app will **upload** those rows once (then clear the local backup key for that migration path).

---

## Optional: Supabase CLI

If you use the [Supabase CLI](https://supabase.com/docs/guides/cli), you can link the project and run migrations from the repo instead of pasting SQL manually.

---

## Troubleshooting

| Issue | What to check |
|--------|----------------|
| “Invalid API key” | URL and **anon** key in `.env.local`; restart dev server. |
| RLS / empty list | Policies applied; user is **signed in**; JWT not expired. |
| Email sign-up no login | **Confirm email** or spam folder; **Redirect URLs** include `/auth/callback`. |
| Works locally, not on Vercel | Env vars set for **Production**; redirect URL added for production domain. |
