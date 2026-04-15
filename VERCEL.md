# Deploy Ledger on Vercel

This app is a **Next.js** project. Vercel detects it automatically.

## 1. Create a project

1. Go to [vercel.com](https://vercel.com) and sign in (GitHub/GitLab/Bitbucket).
2. **Add New… → Project** and import the Git repository that contains this app.

## 2. Root directory (monorepos only)

If this folder (`dandi`) lives inside a larger repo (e.g. `cursor-course/dandi`):

- Open **Project → Settings → General**.
- Set **Root Directory** to `dandi` (the folder that contains this `package.json`).
- Save and redeploy if prompted.

If the Git repo **is** only this app, leave **Root Directory** empty (repository root).

## 3. Build settings

Vercel should pick:

| Setting           | Value        |
|------------------|--------------|
| Framework        | Next.js      |
| Install Command  | `yarn install` (default with Yarn 4 / Corepack) |
| Build Command    | `yarn build` |
| Output           | (default)    |

`package.json` declares `packageManager: yarn@…`; Vercel enables Corepack and uses Yarn 4.

## 4. Environment variables

**Supabase** (optional — enables sign-in and cloud sync). See `SUPABASE.md` for dashboard setup.

| Name | Required | Description |
|------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | For sync | Project URL from Supabase **Settings → API**. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For sync | **anon public** key from the same page. |

**AI insights** (`/api/expense-insights`):

| Name | Required | Description |
|------|----------|-------------|
| `OPENAI_API_KEY` | No | If set, insights use OpenAI; otherwise heuristics only. |
| `OPENAI_MODEL` | No | Defaults to `gpt-4o-mini`. |
| `OPENAI_BASE_URL` | No | Custom API base URL if needed. |

Add them under **Project → Settings → Environment Variables** (Production / Preview as needed).

Without Supabase, expense data stays in the **browser** (localStorage) only. With Supabase, signed-in users persist rows in Postgres under RLS.

## 5. Deploy

Push to your default branch or click **Deploy** in the dashboard. Preview deployments run on every PR when Git integration is enabled.

## 6. CLI (optional)

```bash
npm i -g vercel
cd dandi   # or your repo root + correct root directory in dashboard
vercel
```

Link the project when prompted; production deploy: `vercel --prod`.
