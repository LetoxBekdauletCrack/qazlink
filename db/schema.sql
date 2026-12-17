create table if not exists pages (slug text primary key, title text not null, created_at timestamptz default now());
create table if not exists links (id uuid primary key default gen_random_uuid(), page_slug text not null references pages(slug), label text not null, url text not null, clicks int not null default 0, created_at timestamptz default now());
create index if not exists links_page_idx on links(page_slug, created_at);
create table if not exists clicks (id bigserial primary key, link_id uuid not null, utm text, at timestamptz default now());
create table if not exists payments (event_id text primary key, link_id uuid not null, amount int not null, at timestamptz default now());
