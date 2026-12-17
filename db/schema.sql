create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  created_at timestamptz default now()
);

create table if not exists pages (
  slug text primary key,
  title text not null,
  bio text not null default '',
  locale text not null default 'ru',
  theme text not null default 'steppe',
  owner_id uuid references users(id) on delete set null,
  created_at timestamptz default now()
);

create table if not exists links (
  id uuid primary key default gen_random_uuid(),
  page_slug text not null references pages(slug) on delete cascade,
  label text not null,
  url text not null,
  kind text not null default 'link',
  price_kzt int not null default 0,
  clicks int not null default 0,
  created_at timestamptz default now()
);
create index if not exists links_page_idx on links(page_slug, created_at);

create table if not exists clicks (
  id bigserial primary key,
  link_id uuid not null references links(id) on delete cascade,
  utm text not null default 'direct',
  at timestamptz default now()
);
create index if not exists clicks_link_idx on clicks(link_id, utm);

create table if not exists leads (
  id bigserial primary key,
  page_slug text not null references pages(slug) on delete cascade,
  contact text not null,
  channel text not null default 'email',
  at timestamptz default now()
);
create index if not exists leads_page_idx on leads(page_slug, at);

create table if not exists payments (
  event_id text primary key,
  link_id uuid not null,
  amount int not null,
  provider text not null default 'kaspi',
  status text not null default 'paid',
  at timestamptz default now()
);
create index if not exists payments_link_idx on payments(link_id);

create table if not exists intents (
  id bigserial primary key,
  plan text not null,
  contact text not null,
  source text not null default 'landing',
  at timestamptz default now()
);
