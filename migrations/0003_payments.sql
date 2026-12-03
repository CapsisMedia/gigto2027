-- Card payments through Stripe Checkout. One row per buyer order. Amounts are
-- computed on the server from the gig catalog; the browser never sets them.
create table if not exists payments (
  id text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  order_id text not null,
  gig_id text not null,
  package_name text not null,
  price_cents integer not null,
  fee_cents integer not null,
  amount_cents integer not null,
  currency text not null,
  status text not null default 'pending',
  attempts integer not null default 0,
  stripe_session_id text unique,
  stripe_payment_intent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  unique (user_id, order_id)
);

-- Stripe event ids already handled, so a re-delivered webhook is a no-op.
create table if not exists stripe_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);
