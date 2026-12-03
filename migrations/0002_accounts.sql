create table if not exists profiles (
  user_id text primary key,
  display_name text not null,
  buyer boolean not null,
  freelancer boolean not null,
  updated_at timestamptz not null default now()
);

create table if not exists studios (
  user_id text primary key,
  data text not null,
  updated_at timestamptz not null default now()
);
