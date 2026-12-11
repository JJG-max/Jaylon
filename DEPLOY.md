# Deploying DueNorth (Vercel + Supabase + Stripe)

Stack: Next.js 16.5.1 (Turbopack, Cache Components), React 19, Supabase (Postgres + Auth), Stripe subscriptions, optional Resend email and an optional OpenAI-compatible LLM. Build command `npm run build`, install `npm install`, Node 22 or newer. A daily cron (`vercel.json`) calls `/api/cron/reminders`.

Do the steps in this order: **1 Supabase -> 2 Stripe (test mode) -> 3 Vercel -> 4 wire Stripe webhook -> 5 test**. Keep Stripe in **test mode** until step 5 passes. Do not paste live keys anywhere until you are ready to charge real cards.

## 0. Check it builds on your computer (optional)
```bash
npm install
npm run typecheck && npm run lint && npm test && npm run build
```

## 1. Supabase (database + login)
1. supabase.com -> **New project**. Pick a region near you (Canada Central). Save the database password. The free plan is enough to start; note that free projects pause after a week of inactivity and are not suitable once you have paying customers (upgrade then).
2. Wait until the project is healthy.
3. **SQL Editor -> New query**, paste the whole of `supabase/migrations/20261209025014_init.sql`, **Run**. (Or: `npx supabase link --project-ref <ref>` then `npx supabase db push`.) This creates 9 tables, turns on row level security on every one, and blocks users from editing their own plan or Stripe ids.
4. **Project Settings -> API Keys**: copy the Project URL, the publishable key and the secret key into the env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.
5. **Authentication -> Sign In / Providers -> Email**: leave **Confirm email ON** for production. (Known gap: see "Known gaps" below.)
6. After step 3 of Vercel you will come back and set **Authentication -> URL Configuration**: Site URL = your Vercel URL, and add `https://<your-domain>/**` to Redirect URLs.
7. Do **not** run `npm run seed` against the production project. It deletes and recreates a demo user (`demo@duenorth.app`) with a password published in the README.

## 2. Stripe (TEST mode)
1. In the Stripe dashboard make sure the **Test mode / Sandbox** toggle is on.
2. **Product catalog -> Add product** "DueNorth Pro", recurring price (e.g. 19.00 CAD / month). Copy the **price ID** (`price_...`) -> `STRIPE_PRICE_PRO`.
3. **Developers -> API keys**: copy the test secret key (`sk_test_...`) -> `STRIPE_SECRET_KEY`.
4. **Settings -> Billing -> Customer portal**: turn the portal on (the "Manage billing" button needs it) and allow cancellation.
5. Webhook: created in step 4 below once you have the Vercel URL.

## 3. Vercel
1. Push this repo to a Git provider Vercel can read (GitHub, GitLab or Bitbucket; see the note on Origin below).
2. vercel.com/new -> import the repo. Framework is detected as Next.js. Leave build/install commands default. Set Node.js version to 22.x or 24.x in Project Settings -> General.
3. Add **every variable** from `.env.example` under Environment Variables (Production at least; Preview too if you want preview deploys to work). Set `NEXT_PUBLIC_APP_URL` to the final address with no trailing slash (you can use the `*.vercel.app` address first, then change it when a custom domain is attached, and redeploy). Name the cron secret exactly `CRON_SECRET`.
4. **Deploy**. Then go back to Supabase step 6.

## 4. Stripe webhook (test mode)
1. Stripe -> **Developers -> Webhooks -> Add endpoint**: `https://<your-domain>/api/stripe/webhook`.
2. Subscribe to exactly: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`.
3. Copy the **signing secret** (`whsec_...`) -> `STRIPE_WEBHOOK_SECRET` on Vercel -> **Redeploy** (env var changes need a new deployment).

## 5. Test end to end (still test mode)
1. Open the site, sign up, log in.
2. Settings -> **Upgrade to Pro**, pay with test card `4242 4242 4242 4242`, any future expiry, any CVC.
3. Back in the app the plan should read Pro. If not, check Stripe -> Webhooks -> the endpoint's recent deliveries.
4. Click **Manage billing** and cancel; the plan should drop back to free.
5. Try the free limits (6th client / 6th invoice should be refused).
6. Create two accounts and confirm neither can see the other's clients or invoices (this is the PIPEDA-critical check).
7. Hit `https://<your-domain>/api/cron/reminders` with no header: expect 401. With `Authorization: Bearer <CRON_SECRET>`: expect `No opted-in reminders are due.`

## 6. Going live (only after step 5 passes)
Repeat Stripe steps 2-4 in **live mode** (new product/price, live `sk_live_...`, a **new** webhook endpoint with its own `whsec_`), replace the three Stripe env vars on Vercel, redeploy, and do one real small purchase and refund. Replace the demo GST number in Settings before showing the app to anyone. Connect Resend on a domain you own before emailing real clients, and review CASL consent for any automatic reminders.

## Known gaps (found by reading the code, see PR description)
- Auth callback (`/auth/callback`), `/forgot-password` and `/reset-password` exist. They build and respond locally, but the full email flow (confirm link, reset link) has not been tested against a real Supabase project with real email delivery. In Supabase -> Authentication -> URL Configuration add `https://<your-domain>/auth/callback` (covered by `https://<your-domain>/**`).
- Dependencies flagged by `npm audit`: `zod` (high, runtime, fix needs v4 major), `vitest`/`tinypool` (dev only). Not changed here.
- Origin note: Vercel's Git integration reads GitHub/GitLab/Bitbucket. If the repo only lives on Cursor Origin, connect Vercel to Origin through Cursor's flow, or deploy with `npx vercel` from this folder. Do not mirror to GitHub just for this unless you want to.
