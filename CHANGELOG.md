# Changelog

All notable changes to Gig To Do are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- The project is licensed under the GNU Affero General Public License v3.0 (AGPL-3.0). See `LICENSE`.

### Changed

- Install requires npm 11 or newer. `npm ci` on this lockfile fails on npm 10.

## [1.1.0] - 2026-12-03

Marketplace release: listings and orders are shared between accounts, card payments are held until the buyer approves the delivery, and freelancers are paid out through Stripe.

### Added

- Shared marketplace data in Postgres (migration `0004_marketplace.sql`): gigs, job briefs, proposals, orders, order messages, disputes, reviews and notices live in their own tables and are visible to the people involved across accounts. A gig published by one account can be found, ordered and paid by other accounts.
- Order page for both sides: the buyer and the freelancer see the same order, status, files and a message thread.
- Proposals received: the author of a brief sees the proposals sent on it and can shortlist or decline them.
- Held card payments with payouts to freelancers (Stripe Connect, separate charges and transfers): the buyer's card payment is held on the platform's Stripe balance until the buyer approves the delivery; then the freelancer's share (package price minus the commission set on the desk) is transferred to the freelancer's connected Stripe account.
- Freelancer payout setup on the account page: Stripe-hosted onboarding for a connected account, the Stripe Express dashboard link, and a readiness check. Buyers cannot pay a freelancer's gigs by card until that freelancer's account can receive transfers and has no requirements due.
- Refunds through Stripe: cancel-and-refund on the order (seller before payout, buyer while the order is still active, operator at any time). If the freelancer was already paid, the transfer is reversed before the refund.
- Disputes that block payout: opening a dispute holds the payout until the operator resolves it (payout goes ahead) or refunds the buyer. Bank card disputes reported by Stripe also hold the payout.
- Stripe webhook handling for `charge.refunded`, `charge.dispute.created` / `updated` / `closed`, `transfer.reversed`, and a second endpoint `/api/stripe/connect-webhook` for connected-account updates. Each event is signature-checked and processed once.
- Email notices over SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, optional `SMTP_SECURE`): new order, payment held, delivered, revision requested, approved and paid out, payout waiting for setup, refund or cancellation, disputes, order messages and proposal updates. Without SMTP the site runs normally and keeps notices in the app. Every send is recorded in an `email_log` table.
- Site operator role: one operator account per site runs the admin desk. Set it with `ADMIN_EMAIL`, or the first account to claim the desk becomes the operator; once there is an operator nobody else can claim it.
- Admin desk: list of registered accounts, moderation of every listing on the site, site-wide counts of orders, held payments, payouts, refunds and disputes, and Stripe / Connect / SMTP status.
- "Sample" labels on the built-in catalog gigs, briefs and profiles.
- Unit tests for order pricing, payout readiness, payout release, refund planning and payout state after Stripe refund and dispute events.
- Creator credit: CapsisMedia (https://capsismedia.com), with company details in `COMPANY.txt` and a line in the site footer and `INSTALL.md`.

### Changed

- Desk settings (fees, permissions, categories, branding, email switches, moderation) are site-wide settings stored in the database and apply to every visitor.
- The buyer fee and commission are fixed on each order when it is placed; card charges and payouts use those amounts.
- Hidden listings are hidden for everyone except their owner and the operator, and cannot be ordered. Suspended accounts cannot order or publish, and their listings leave browse.
- Orders on sample catalog gigs are recorded as sample orders without payment; sample briefs do not accept proposals.
- Interface text about payments, email and the desk now describes what the site actually does.

### Upgrade notes

- `npm run build` applies `0004_marketplace.sql` to an existing 1.0.0 database; migrations 0001–0003 are not changed.
- Orders, gigs and briefs that 1.0.0 stored in each account's private studio data are not moved into the shared tables. The desk has to be claimed again.
- New optional variables: `ADMIN_EMAIL`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`. Add the new Stripe webhook events and the Connect event destination listed in `INSTALL.md`.

## [1.0.0] - 2026-12-03

First release packaged for installing on your own server.

### Added

- Standalone install on any Node.js 22+ host with PostgreSQL 16+: `INSTALL.md`, `.env.example`, `npm run build` (builds and applies database migrations), `npm run db:migrate`, `npm start`, and examples for Caddy, nginx and systemd.
- Email and password sign-in with sessions stored in the site's own Postgres database; secure `__Host-` cookies on HTTPS.
- Optional Google and X sign-in using the site owner's own OAuth app credentials (`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, `X_CLIENT_ID` / `X_CLIENT_SECRET`). The buttons only appear when both values are set.
- Stripe card payments through Stripe Checkout: the amount is computed on the server from the package price plus the buyer fee, and a signed webhook (`/api/stripe/webhook`) confirms the payment.
- Payments section on the admin desk showing whether Stripe and its webhook secret are set, with the webhook URL.

### Changed

- The server build targets a plain Node.js server by default (Vercel is detected automatically).
- `BETTER_AUTH_SECRET` is required whenever `DATABASE_URL` is set.

## Original package - 2026-10-10

Unversioned source package (date taken from its `package-lock.json`). Freelance marketplace with gigs and packages, job briefs and proposals, contests, custom requests, orders with files, an inbox, disputes, reviews, notifications and an admin desk. Marketplace activity was stored per account.

[Unreleased]: #unreleased
[1.1.0]: #110---2026-12-03
[1.0.0]: #100---2026-12-03
