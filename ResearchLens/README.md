# ResearchLens

ResearchLens is a React, Vite, TypeScript, and Tailwind research workspace with Supabase Auth/PostgreSQL/Storage, Crossref and OpenAlex discovery, PDF reading, citation formatting, and server-side AI tools.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set `VITE_SUPABASE_URL` plus `VITE_SUPABASE_ANON_KEY`. Paste the Supabase publishable key into `VITE_SUPABASE_ANON_KEY`; the app passes it to the Supabase client as the public browser key.
   For Vercel, set the same variable names in **Project Settings → Environment Variables** for Production (and Preview if needed). Set the project root directory to `ResearchLens`. Vite reads these values at build time, so redeploy after changing them.
   In Supabase Auth URL Configuration, allow `https://researchlens-beta.vercel.app/reset-password` and the local `/reset-password` URL for the development server's current origin.
4. Apply `supabase/migrations/001_researchlens.sql` in the Supabase SQL Editor (or with the Supabase CLI). Apply `003_qris_payments.sql`, `004_premium_packages.sql`, then `005_sumopod_payments.sql` after the initial schema (and after `002_researchlens_reconcile.sql` if that repair migration was needed).
5. Copy `supabase/functions/.env.example` to `supabase/functions/.env` and set `GEMINI_API_KEY` for local Edge Function development. Optionally set `GEMINI_MODEL` (defaults to `gemini-3.5-flash-lite`) and `APP_ORIGIN` (your deployed frontend origin). These are server-side settings; do not use a `VITE_` prefix.
6. Link the Supabase CLI to your project, then deploy the functions:

   ```sh
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase secrets set --env-file supabase/functions/.env
   npx supabase functions deploy researchlens-ai
   npx supabase functions deploy researchlens-admin
   npx supabase functions deploy researchlens-payment --no-verify-jwt
   ```

   Set `SUMOPOD_API_KEY` as a Supabase secret. Configure the Sumopod payment webhook to call `https://<project-ref>.supabase.co/functions/v1/researchlens-payment` and store its `X-Webhook-Token` value as `SUMOPOD_WEBHOOK_TOKEN`. Never put either payment secret in browser code or a `VITE_` variable. The AI tools return an error until `researchlens-ai` is deployed and `GEMINI_API_KEY` is set in Supabase. Never paste the Gemini key into browser code or a `VITE_` variable. To run the function locally, use `npx supabase functions serve researchlens-ai --env-file supabase/functions/.env`.

   If a key has been shared in a chat or committed to source control, revoke it and generate a replacement before using it.

7. Start the frontend with `npm run dev`.

The Supabase Auth sign-up flow may require email confirmation depending on your project's Auth settings. After account creation, grant an initial administrator role directly in the trusted Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'admin@example.com');
```

Never put a Gemini key or Supabase service-role key in a `VITE_` variable or browser code. The AI and account-administration functions require server-side secrets. Supabase provides `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions; do not add it to `.env`.

## Implemented capabilities

- Email/password registration, login, and logout through Supabase Auth.
- Persistent, per-user research projects, scholarly records, saved outputs, and citations protected by RLS.
- Direct Crossref and OpenAlex API search; search metadata is saved as returned, not generated.
- Private PDF uploads to Supabase Storage with a 25 MB file limit, browser PDF text extraction, and signed-URL reading.
- Authenticated Google Gemini requests through an Edge Function. AI prompts use supplied source text only and explicitly avoid invented papers, citations, DOIs, or findings.
- Free accounts can search literature, manage their library, and create citations. Projects and AI research tools require an active paid package.
- AI usage allowances enforced by a database function: Free 0, Premium 200, administrators 1,000 prompts per month.
- Admin-only user listing, plan assignment, account suspension/restoration, and usage statistics through a role-checked Edge Function.
- Draft APA 7, IEEE, Harvard, and Chicago-style citations from supplied metadata; PDF and DOCX exports of saved research outputs.

## Product integration notes

Free, Harian, and Bulanan packages are implemented. Harian costs Rp1,500 for 24 hours; Bulanan costs Rp30,000 for 30 days. Sumopod creates the QRIS payment link and the signed webhook activates access only after a successful payment. Keep the Sumopod API key and webhook token server-side.

PDF text extraction is performed in the user's browser before being sent for analysis. Scanned/image-only PDFs need OCR, which is not included. Citation output is a metadata-based draft and should be checked against the publisher record and the user's institutional style guide. AI outputs are research aids, not verified scholarly conclusions.

The SQL file is an initial-install migration. For changes to an already deployed database, create and apply a new forward migration rather than editing an applied migration.

If `001_researchlens.sql` was only partially run and reports that `plan_name` or another object already exists, do not rerun it. Run `supabase/migrations/002_researchlens_reconcile.sql` in the Supabase SQL Editor instead. It uses guarded type/table creation, `CREATE OR REPLACE` functions, replace-in-place triggers and policies, and a final schema/RLS check; it does not drop tables or data.
