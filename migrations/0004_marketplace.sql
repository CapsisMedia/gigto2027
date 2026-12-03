-- Shared marketplace data. Earlier versions kept listings and orders inside
-- each account's private "studio" JSON; from 0004 on they live here so every
-- account sees the same gigs, jobs, orders and conversations.

-- Site-wide settings (the admin desk) and the single operator account.
create table if not exists site_settings (
  id integer primary key default 1 check (id = 1),
  operator_user_id text references "user" ("id") on delete set null,
  data text not null default '{}',
  updated_at timestamptz not null default now()
);
insert into site_settings (id) values (1) on conflict (id) do nothing;

create table if not exists gigs (
  id text primary key,
  seller_id text not null references "user" ("id") on delete cascade,
  data text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gigs_seller_idx on gigs (seller_id);

create table if not exists jobs (
  id text primary key,
  client_id text not null references "user" ("id") on delete cascade,
  data text not null,
  created_at timestamptz not null default now()
);
create index if not exists jobs_client_idx on jobs (client_id);

create table if not exists proposals (
  id text primary key,
  job_id text not null references jobs ("id") on delete cascade,
  freelancer_id text not null references "user" ("id") on delete cascade,
  bid text not null,
  days integer not null,
  letter text not null,
  status text not null default 'Sent',
  created_at timestamptz not null default now(),
  unique (job_id, freelancer_id)
);

-- Orders are visible to their buyer and their seller. demo = an order on a
-- built-in sample gig (no real seller, no card payment).
create table if not exists orders (
  id text primary key,
  buyer_id text not null references "user" ("id") on delete cascade,
  seller_id text references "user" ("id") on delete set null,
  gig_id text not null,
  demo boolean not null default false,
  title text not null,
  seller_name text not null,
  buyer_name text not null,
  package_name text not null,
  price_cents integer not null,
  fee_cents integer not null,
  commission_cents integer not null default 0,
  days integer not null,
  status text not null default 'Active',
  note text not null,
  files text not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_buyer_idx on orders (buyer_id);
create index if not exists orders_seller_idx on orders (seller_id);

create table if not exists order_messages (
  id text primary key,
  order_id text not null references orders ("id") on delete cascade,
  sender_id text references "user" ("id") on delete set null,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists order_messages_order_idx on order_messages (order_id);

create table if not exists disputes (
  id text primary key,
  order_id text not null unique references orders ("id") on delete cascade,
  opened_by text references "user" ("id") on delete set null,
  reason text not null,
  detail text not null,
  status text not null default 'Open',
  resolution text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists reviews (
  id text primary key,
  order_id text not null unique references orders ("id") on delete cascade,
  gig_id text not null,
  author_id text references "user" ("id") on delete set null,
  author_name text not null,
  rating integer not null,
  body text not null,
  package_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists notices (
  id text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  href text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notices_user_idx on notices (user_id, created_at desc);

-- Freelancer payout accounts (Stripe Connect connected accounts, Accounts v2).
create table if not exists payout_accounts (
  user_id text primary key references "user" ("id") on delete cascade,
  stripe_account_id text not null unique,
  transfers_status text not null default 'pending',
  requirements_due integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists email_log (
  id text primary key,
  to_user_id text,
  kind text not null,
  subject text not null,
  status text not null,
  error text,
  created_at timestamptz not null default now()
);

-- Card payments now belong to shared orders and carry the hold / payout state.
alter table payments add column if not exists seller_id text;
alter table payments add column if not exists seller_account_id text;
alter table payments add column if not exists seller_amount_cents integer;
alter table payments add column if not exists commission_cents integer not null default 0;
alter table payments add column if not exists charge_id text;
alter table payments add column if not exists payout_state text not null default 'none';
alter table payments add column if not exists transfer_id text;
alter table payments add column if not exists transfer_reversal_id text;
alter table payments add column if not exists refund_id text;
alter table payments add column if not exists refunded_cents integer not null default 0;
alter table payments add column if not exists stripe_dispute_id text;
alter table payments add column if not exists stripe_dispute_status text;
alter table payments add column if not exists last_error text;
create index if not exists payments_intent_idx on payments (stripe_payment_intent);
create index if not exists payments_charge_idx on payments (charge_id);
