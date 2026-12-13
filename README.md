# DueNorth

DueNorth is a small subscription app for freelancers and studios. It keeps clients, invoices, and follow-up emails in one place. New invoices default to Canadian dollars, and the tax picker includes GST, HST, PST, RST, and QST.

You can run it on your own computer, then put it on the internet with [Vercel](https://vercel.com) and charge a monthly fee with [Stripe](https://stripe.com).

## What you need

Install [Node.js 22](https://nodejs.org) (the version that says “LTS” or newer is fine). You will also create free accounts as you go:

| Account | Required? | What it does |
| --- | --- | --- |
| [Supabase](https://supabase.com) | Yes | Login and the database. Each customer only sees their own rows. |
| [Stripe](https://stripe.com) | Yes, before you charge anyone | Checkout, the billing page, and the Pro plan. |
| [Resend](https://resend.com) | Optional | Sends follow-up email from the app. |
| An AI provider | Optional | Writes follow-up wording. Without a key, DueNorth uses a template. |
| [Vercel](https://vercel.com) | When you deploy | Hosts the website. |

## Run it on your computer

Open a terminal in this folder.

```bash
npm install
cp .env.example .env.local
```

The fastest path is a free Supabase project in the cloud (no Docker). Local Supabase is below if you want everything on your machine.

### 1. Create the Supabase project

1. Sign up at [supabase.com](https://supabase.com) and click **New project**.
2. Pick a name, a database password (save it somewhere), and a region close to you. Canada Central is a good default.
3. Wait until the project says it is healthy.
4. Open **Project Settings → API Keys**.
5. Copy the **Project URL** into `NEXT_PUBLIC_SUPABASE_URL`.
6. Copy the **publishable** key into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
   If you only see a “anon” key, paste that. It is the older name for the same public key.
7. Copy the **secret** key into `SUPABASE_SECRET_KEY`.
   If you only see a “service_role” key, paste that. Keep this key on the server. Never put it in a `NEXT_PUBLIC_` variable and never commit it.

### 2. Turn off email confirmation while you are learning

In the Supabase dashboard open **Authentication → Sign In / Providers → Email** and turn **Confirm email** off. People can then sign up and log in immediately. Turn it back on before you launch if you want new users to prove they own the address.

### 3. Create the tables

1. In the dashboard, open **SQL Editor → New query**.
2. Open `supabase/migrations/20261209025014_init.sql` from this project, copy the whole file, paste it into the editor, and click **Run**.
3. You should see “Success”. That file creates the tables, turns on row level security (so one customer cannot read another customer’s invoices), and blocks people from marking themselves Pro.

If you install the [Supabase CLI](https://supabase.com/docs/guides/cli) later, you can do the same thing with `npx supabase link` and `npx supabase db push`.

### 4. Load the demo studio

With `.env.local` filled in:

```bash
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo login:

- Email: `demo@duenorth.app`
- Password: `North-demo-2026`

The demo studio is **Northwind Studio** in Toronto. It already has five clients and four invoices, including one that is overdue and one public invoice at [http://localhost:3000/i/maple-goods-demo](http://localhost:3000/i/maple-goods-demo). Change this password before you show the app to anyone else. `npm run seed` deletes and recreates that demo user.

### 5. Try the app

- Dashboard shows outstanding money, paid money, and overdue invoices.
- Clients has a pipeline: lead, active, paid, overdue. Open a client to add a note.
- Invoices lets you edit line items. Tax is calculated in cents, including Quebec GST + QST as two lines.
- Follow-ups lets you draft an email and press **Send**. Nothing is emailed until you do that.
- **Open in email app** works even before Resend is connected.
- Settings is where the business address and the upgrade button live.

The free plan stops at 5 clients and 5 invoices. The database enforces that, not just the screen.

## Stripe (the Pro plan)

Do this in **test mode** first. The toggle is in the Stripe dashboard.

1. Create a product named **DueNorth Pro**.
2. Add a recurring price of **$19 CAD per month** (or whatever you want to charge). Copy the price ID (`price_...`) into `STRIPE_PRICE_PRO`.
3. Copy the test secret key (`sk_test_...`) into `STRIPE_SECRET_KEY` and the publishable key (`pk_test_...`) into `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`.
4. Install the [Stripe CLI](https://stripe.com/docs/stripe-cli) and, in a second terminal, run:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

5. Copy the webhook signing secret it prints (`whsec_...`) into `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`.
6. In the app, open **Settings → Upgrade to Pro** and pay with the test card `4242 4242 4242 4242`.
7. Stripe calls your webhook. The account should switch to Pro. That is also what unlocks AI drafts and automatic reminders.

The label `NEXT_PUBLIC_PRO_PRICE_LABEL` is only text on the website. Stripe charges the price you created.

In the Stripe dashboard, open **Settings → Billing → Customer portal** and turn the portal on so people can cancel. The **Manage billing** button uses it.

## Email

1. Create a [Resend](https://resend.com) account and verify a domain you own.
2. Create an API key. Put it in `RESEND_API_KEY`.
3. Set `EMAIL_FROM` to an address on that domain, for example `DueNorth <invoices@yourdomain.com>`.

Until those two values exist, **Send** explains that email is not connected and does not pretend the message went out. **Open in email app** still works.

## AI wording

Set `LLM_API_KEY` to a key from any provider that offers the OpenAI chat API (OpenAI, Groq, OpenRouter, and others). Set `LLM_BASE_URL` and `LLM_MODEL` to match that provider. Pro accounts then get a generated draft when they press **Write a draft**. If the key is missing or the request fails, DueNorth falls back to the template.

Free accounts always get the template. AI wording is a Pro feature.

## Automatic reminders

On an invoice, you can opt in to “send this reminder automatically”. That box is the customer’s permission. DueNorth will not email anyone else on its own.

The daily job is `GET /api/cron/reminders`. It only sends when all of these are true:

- the invoice’s automatic reminder box is on
- the account is Pro
- the follow-up date is today or earlier
- the invoice is not a draft and not paid
- Resend is configured

Set `CRON_SECRET` to a long random string. The request must send `Authorization: Bearer <that secret>`.

On your computer you can also press **Send opted-in reminders that are due** on the Follow-ups page. That only looks at the account you are logged into.

## Deploy to Vercel

1. Push this project to GitHub or Origin.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Before the first deploy, open **Environment Variables** and add every value from `.env.example`. Use your production Supabase URL and keys. Set `NEXT_PUBLIC_APP_URL` to the Vercel address, with no slash at the end, for example `https://duenorth.vercel.app`.
4. Deploy.
5. In Supabase, open **Authentication → URL configuration**. Set the site URL to your Vercel address and add `https://your-domain.com/**` to the redirect allow list.
6. In Stripe, add a webhook endpoint `https://your-domain.com/api/stripe/webhook` and subscribe to:
   - `checkout.session.completed`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   Put that endpoint’s signing secret in `STRIPE_WEBHOOK_SECRET` on Vercel and redeploy.
7. Vercel Cron calls `/api/cron/reminders` once a day at 14:00 UTC (morning in eastern Canada). It only works if `CRON_SECRET` is set. Vercel sends that secret for you when the variable has that exact name.

## Tests

```bash
npm test
```

That checks invoice totals (including GST/HST/QST rounding) and the Stripe webhook handler, including a bad signature. It does not call Stripe or Supabase.

## Project map

- `app/` pages: marketing site, login, the signed-in app, and public invoices at `/i/[token]`
- `supabase/migrations/` the database. Run this in the Supabase SQL editor or with the CLI.
- `scripts/seed.mjs` the Northwind Studio demo
- `lib/invoice-math.ts` money and tax, in cents
- `lib/stripe/billing.ts` what a Stripe event does to a plan
- `proxy.ts` keeps the login cookie fresh and sends signed-out people to the login page

## Run Supabase on your computer instead

This needs [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
npx supabase start
npx supabase status
```

Copy the API URL, anon key, and service_role key into `.env.local` (anon → publishable, service_role → secret). Then `npm run seed` and `npm run dev`.

`npx supabase db reset` reapplies the migration. Run `npm run seed` again afterwards. Email confirmation is already off in `supabase/config.jsonc`.

## Suggested price and launch

$19 CAD a month is a reasonable Pro price. A freelancer who gets one late invoice paid has already covered it, and it sits under most “all-in-one” studio tools. You can also offer a yearly price around $190 CAD (two months free) once a few people are paying monthly.

A simple launch order:

1. Use DueNorth yourself for real invoices before you sell it. Fix the sentences that feel awkward.
2. Keep Stripe in test mode until a friend can upgrade and cancel without your help.
3. Turn on email confirmation, connect Resend on a domain you own, and replace the demo password.
4. Offer the first 20 people a founder price (for example $12 CAD/month) with a Stripe coupon.
5. Tell them where to talk to you when something breaks. A single email address is enough.
6. In Canada, once your revenue crosses the small-supplier threshold (currently $30,000 over four consecutive calendar quarters), you generally need to register for GST/HST and charge it on the subscription. Confirm that with an accountant. Stripe Tax can add the tax later. This README is not tax advice.

Do not launch with the demo GST number `123456789RT0001`. Put your own number in Settings, or leave it blank until you have one.

Deployment: hosted on Vercel, deployed automatically from the `main` branch of this repository.
