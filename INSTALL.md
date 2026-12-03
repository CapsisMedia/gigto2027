# Gig To Do — install on your own host

Gig To Do is a freelance marketplace (gigs, jobs, proposals, contests, orders, messages, and an admin desk). It is a plain Node.js app backed by PostgreSQL. It runs on any Linux VPS or server you control. Card payments go through Stripe when you add your Stripe keys.

This archive is the application source. It does not include `node_modules`; you install those yourself. `CHANGELOG.md` lists what changed in each release.

Gig To Do was created by CapsisMedia (https://capsismedia.com). Company details are in `COMPANY.txt`.

## Requirements

- Node.js 22 or newer and npm 11 or newer
- PostgreSQL 16 or newer
- A domain name with HTTPS in front of the app (nginx, Caddy, or Cloudflare). Sign-in cookies only stick on HTTPS.
- Optional: a Stripe account with Connect enabled, for card payments and payouts to freelancers
- Optional: an SMTP server (your mail provider's SMTP relay) for email notices

## What works out of the box

- A shared marketplace in your Postgres database: gigs, job briefs and proposals, orders, order messages, disputes, reviews and notices are visible to the people involved, across accounts.
- Email and password sign-in.
- The admin desk, run by one operator account (step 8).
- Card payments through Stripe once the Stripe variables are set: the buyer pays, the money is held on the platform's Stripe balance until the buyer approves the delivery, and then the freelancer's share is transferred to the freelancer's own Stripe account (step 6).
- Refunds and disputes through Stripe (step 6).
- Email notices over SMTP once the SMTP variables are set (step 9).

## What is not included

- Sample catalog: the gigs, briefs, contests and profiles that ship with the app are samples, marked "Sample" in the interface. Orders on sample gigs are recorded but cannot be paid, and sample briefs cannot receive proposals. Real listings come from accounts on your site.
- Email address verification at sign-up and password-reset email. Accounts sign in with the email and password they registered.
- Contests and custom requests are kept per account (they are not shared marketplace features yet).
- Google and X sign-in are off by default. They turn on when you add your own Google / X OAuth app credentials (see step 7). Without them the buttons are hidden and people use email and password.

## 1. Unpack and install

```bash
unzip gig-to-do-install.zip -d gig-to-do
cd gig-to-do
npm ci
```

`npm ci` needs `package-lock.json`. Do not delete it. This lockfile needs npm 11 or newer; npm 10 fails.

## 2. Database

Create an empty database and a user that owns it. Example on Debian/Ubuntu:

```bash
sudo apt install postgresql
sudo -u postgres createuser --pwprompt gigtodo
sudo -u postgres createdb --owner=gigtodo gigtodo
```

The connection string looks like this:

```text
postgres://gigtodo:YOUR_PASSWORD@127.0.0.1:5432/gigtodo
```

The app creates its tables from `migrations/*.sql`. `npm run build` applies them, and you can run them on their own with `npm run db:migrate`. Do not paste those files in by hand. Each file runs once and is recorded in a `_migrations` table.

Without `DATABASE_URL` the app falls back to a temporary in-memory database that disappears when the process stops. Use that only for a quick local look, never for a public site.

## 3. Environment

Copy `.env.example` to `.env` and fill it in. Never commit `.env`.

| Variable | Required | Value |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres URL from step 2 |
| `BETTER_AUTH_SECRET` | Yes | A long random string, at least 32 characters |
| `BETTER_AUTH_URL` | Yes | The public origin, exactly, e.g. `https://gigs.example.com` (no path, no trailing slash) |
| `VITE_AUTH_ENABLED` | Yes | `true` |
| `NITRO_PRESET` | No | `node-server` (the default) |
| `PORT`, `HOST` | No | Where the Node server listens, e.g. `3000` and `127.0.0.1` |
| `ADMIN_EMAIL` | No | Email of the account that runs the admin desk, see step 8 |
| `STRIPE_SECRET_KEY` | For card payments | Your Stripe secret key (`sk_test_…` while testing) |
| `STRIPE_WEBHOOK_SECRET` | For card payments | Signing secret of the `/api/stripe/webhook` endpoint (`whsec_…`), see step 6 |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | For card payments | Signing secret of the `/api/stripe/connect-webhook` event destination (`whsec_…`), see step 6 |
| `STRIPE_PUBLISHABLE_KEY` | No | Not used by the hosted Checkout page; safe to leave empty |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | For email | Your SMTP server, login and sender address, see step 9 |
| `SMTP_SECURE` | No | `true` for implicit TLS (usually port 465); leave empty for STARTTLS on 587 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Your own Google OAuth app, see step 7 |
| `X_CLIENT_ID`, `X_CLIENT_SECRET` | No | Your own X (Twitter) OAuth 2.0 app, see step 7 |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Load the file into your shell before building:

```bash
set -a; . ./.env; set +a
```

## 4. Build

```bash
set -a; . ./.env; set +a
npm run build
```

This produces `.output/` (the server) and applies the database migrations. The database must be reachable from the machine that builds.

## 5. Run

```bash
node --env-file=.env .output/server/index.mjs
```

(`npm start` does the same if the variables are already in the environment.) The server listens on `HOST:PORT` (default `0.0.0.0:3000`). Keep it on `127.0.0.1` and put a reverse proxy with TLS in front.

### Reverse proxy and HTTPS

Caddy (gets a certificate automatically):

```text
gigs.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

nginx (with a certificate from certbot):

```nginx
server {
    listen 443 ssl;
    server_name gigs.example.com;
    ssl_certificate     /etc/letsencrypt/live/gigs.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/gigs.example.com/privkey.pem;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

On HTTPS the sign-in cookies are `__Host-` prefixed and `Secure`. A public site on plain `http://` will not keep people signed in. The one exception is a local trial on `http://localhost` or `http://127.0.0.1`, where cookies work without TLS.

### Keep it running (systemd example)

```ini
# /etc/systemd/system/gigtodo.service
[Unit]
Description=Gig To Do
After=network.target postgresql.service

[Service]
WorkingDirectory=/srv/gig-to-do
EnvironmentFile=/srv/gig-to-do/.env
ExecStart=/usr/bin/node .output/server/index.mjs
Restart=on-failure
User=gigtodo

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now gigtodo
```

After an update: `git pull` or unpack the new archive, then `npm ci`, `npm run build`, and restart the service. `npm run build` applies new migrations (for example `0004_marketplace.sql`) to your existing database; earlier ones are not run again. See `CHANGELOG.md` for what changed.

Upgrading from 1.0.0: orders, gigs and briefs that 1.0.0 kept inside each account's private studio data are not moved into the new shared tables. Saved items, contest entries, custom requests and inbox threads carry over. The desk settings start from the defaults and the desk has to be claimed again (step 8).

## 6. Stripe card payments, held funds and payouts

The app uses Stripe Checkout (Stripe's hosted payment page) and Stripe Connect with *separate charges and transfers*:

1. **Buyer pays.** The order page opens a Checkout Session. The server computes the amount from the order row: package price plus the buyer fee set on the admin desk. The browser never sends an amount. The charge lands in the platform's (your) Stripe balance with `transfer_group` = the order id.
2. **Held.** The webhook marks the payment paid and the order shows "Paid · held until the buyer accepts". Nothing is sent to the freelancer yet.
3. **Approved → payout.** When the buyer approves the delivery, the server creates one Stripe Transfer of the freelancer's share (package price minus the commission set on the desk) to the freelancer's connected account, linked to the charge (`source_transaction`) and protected by an idempotency key so it can never be paid twice. The platform keeps the buyer fee plus the commission; Stripe's processing fees come out of the platform's balance.
4. **Refunds** go through Stripe (`Refund` on the PaymentIntent). If the freelancer was already paid, the Transfer is reversed first. If Stripe refuses, the app shows the error and does not mark anything refunded. Before payout the seller can cancel and refund, the buyer can cancel while the order is still Active, and the operator can refund at any time (including from a dispute).
5. **Disputes.** Opening a dispute on an order blocks the payout until the operator resolves it (payout goes ahead) or refunds it. A card dispute from the bank (`charge.dispute.*`) blocks the payout as well, and a lost one is treated as refunded.

### Freelancer payouts (Connect onboarding)

Freelancers open **Account → Payouts → Set up payouts**. The app creates a Stripe connected account for them (Accounts v2, recipient configuration, Express dashboard, platform responsible for fees and losses) and sends them to Stripe's hosted onboarding. Until Stripe reports transfers as active and no requirements are currently due, buyers cannot pay that freelancer's gigs by card; the order page says so. If a buyer approves an order while the freelancer is still not ready, the payout waits and is sent automatically when their account becomes ready.

### Setup

1. In the Stripe Dashboard, enable **Connect** for your account and copy a secret key. Start in test mode.
2. Add a webhook endpoint (**Developers → Webhooks → Add destination**, events from *your account*):
   - URL: `https://YOUR-DOMAIN/api/stripe/webhook`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `transfer.reversed`
   - Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
3. Add a second event destination for **connected accounts** with the *thin* payload:
   - URL: `https://YOUR-DOMAIN/api/stripe/connect-webhook`
   - Events: `v2.core.account[configuration.recipient].capability_status_updated` and `v2.core.account[requirements].updated`
   - Copy its signing secret into `STRIPE_CONNECT_WEBHOOK_SECRET`.
4. Set `STRIPE_SECRET_KEY`, restart the server (no rebuild needed).
5. Test: freelancer account sets up payouts (test mode accepts Stripe's test data), publishes a gig; a second account orders it and pays with card `4242 4242 4242 4242`, any future date, any CVC; the freelancer marks it delivered; the buyer approves; the Transfer appears under **Connect → Transfers**.

The webhooks are the source of truth. Each one is checked against its signing secret (a bad signature gets HTTP 400) and each event id is processed once (a re-delivered event is ignored). If a buyer returns from Checkout before the webhook arrives, the order page asks Stripe directly so the status still updates.

Local testing with the Stripe CLI:

```bash
stripe listen --forward-to http://127.0.0.1:3000/api/stripe/webhook
# copy the whsec_… it prints into STRIPE_WEBHOOK_SECRET and restart the app
```

Charges are in USD, the currency the site shows. Connect payouts depend on the countries Stripe supports for your platform; check Stripe's Connect documentation for your country. If `STRIPE_SECRET_KEY` is not set, orders are recorded without payment, the order page says "Card payments are not configured on this site", and everything else keeps working. The admin desk's Payments section shows which Stripe secrets are set and the exact endpoint URLs.

Going live: switch to live keys, create the same two endpoints in live mode, and use their live signing secrets.

## 7. Optional: Google and X sign-in

These use your own OAuth apps. Each provider turns on only when both its id and secret are set; otherwise its button is hidden.

- Google: create an OAuth client (type "Web application") in Google Cloud Console. Authorized redirect URI: `https://YOUR-DOMAIN/api/auth/callback/google`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- X: create an app with OAuth 2.0 in the X developer portal. Callback URL: `https://YOUR-DOMAIN/api/auth/callback/twitter`. Set `X_CLIENT_ID` and `X_CLIENT_SECRET`.

Restart the server after changing them.

## 8. First account and the site operator

Open `/login`, create an account with email and password, and choose buyer, freelancer, or both.

The admin desk (`/admin`) belongs to one **operator** account for the whole site. Its settings (fees, permissions, moderation, branding, email switches) apply to everyone.

- If `ADMIN_EMAIL` is set, only the account with that email can claim the desk, and it can take it over from another account at any time. Sign-up does not verify email addresses, so register that account yourself before you make the site public.
- If `ADMIN_EMAIL` is empty, the first account to press **Claim the desk** becomes the operator. Once there is an operator, nobody else can claim it.

The operator can hide listings (hidden listings disappear for everyone except their owner and the operator, and cannot be ordered), warn or suspend accounts (suspended accounts cannot order or publish, and their listings leave browse), settle disputes and refund orders. There is no separate root password in this package.

## 9. Email notices (SMTP)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` (and `SMTP_SECURE=true` if your provider uses port 465), then restart. The app then emails the people involved about: new orders, payment received and held, delivery, revision requests, approval and payout, payout waiting for payout setup, refunds and cancellations, disputes (opened, updated, and bank disputes), order messages, and proposal updates. Each email has a short text and a link back to the site; it never contains passwords or keys. The operator can switch groups of emails off on the desk's Email section.

If `SMTP_HOST` is not set, the app runs normally, keeps the notices in the app, and logs once: `[email] SMTP is not configured`. Every send attempt is recorded in the `email_log` table.

## Local trial without a database

```bash
npm ci
npm run dev
```

Open `http://localhost:8080`. Data lives in memory and vanishes when you stop the server.

## Vercel

The app can also build for Vercel: import the repository and set the same variables in the project settings. Vercel is detected automatically. You still need a Postgres database reachable from Vercel, and the Stripe webhook URL is `https://YOUR-VERCEL-DOMAIN/api/stripe/webhook`.
