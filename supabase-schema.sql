-- BranchSync Checkpoint 1 database setup
-- Run this entire script in Supabase Dashboard > SQL Editor.
-- It is designed for a fresh BranchSync project. Do not rerun blindly on a database
-- that already contains tables with different structures.

create extension if not exists pgcrypto;

create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  code text not null unique check (code ~ '^[A-Z0-9_-]{2,20}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  branch_id uuid not null references public.branches(id) on delete restrict,
  role text not null default 'manager' check (role in ('manager','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_branch_id uuid not null references public.branches(id) on delete restrict,
  receiver_branch_id uuid not null references public.branches(id) on delete restrict,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  constraint messages_different_branches check (sender_branch_id <> receiver_branch_id)
);

create index if not exists messages_conversation_time_idx
  on public.messages (sender_branch_id, receiver_branch_id, created_at);
create index if not exists messages_receiver_time_idx
  on public.messages (receiver_branch_id, created_at desc);
create index if not exists profiles_branch_idx on public.profiles(branch_id);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete restrict,
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index if not exists announcements_created_idx on public.announcements(created_at desc);

-- Prevent a user from changing their own role or branch through a normal profile update.
create or replace function public.prevent_profile_privilege_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() = old.id and coalesce(auth.role(), '') <> 'service_role' then
    if new.role <> old.role or new.branch_id <> old.branch_id then
      raise exception 'Profile role and branch assignment cannot be changed by the user.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_privileges on public.profiles;
create trigger protect_profile_privileges before update on public.profiles
for each row execute function public.prevent_profile_privilege_change();

alter table public.branches enable row level security;
alter table public.profiles enable row level security;
alter table public.messages enable row level security;
alter table public.announcements enable row level security;

-- Authenticated users can see the branch directory and register a branch.
drop policy if exists "Authenticated users can view branches" on public.branches;
create policy "Authenticated users can view branches" on public.branches
for select to authenticated using (true);
drop policy if exists "Authenticated users can register branches" on public.branches;
create policy "Authenticated users can register branches" on public.branches
for insert to authenticated with check (true);

-- Users can view their own profile and create only their own profile.
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
for select to authenticated using (id = auth.uid());
drop policy if exists "Users can create own profile" on public.profiles;
create policy "Users can create own profile" on public.profiles
for insert to authenticated with check (id = auth.uid() and role = 'manager');

-- Branch users can read messages sent from or addressed to their branch.
drop policy if exists "Branch users can read their conversations" on public.messages;
create policy "Branch users can read their conversations" on public.messages
for select to authenticated using (
  exists (select 1 from public.profiles p
          where p.id = auth.uid()
          and (p.branch_id = sender_branch_id or p.branch_id = receiver_branch_id))
);
drop policy if exists "Branch managers can send from their branch" on public.messages;
create policy "Branch managers can send from their branch" on public.messages
for insert to authenticated with check (
  sender_id = auth.uid()
  and exists (select 1 from public.profiles p
              where p.id = auth.uid() and p.branch_id = sender_branch_id)
);

-- All signed-in branch profiles can read announcements; only admins can publish.
drop policy if exists "Authenticated users can read announcements" on public.announcements;
create policy "Authenticated users can read announcements" on public.announcements
for select to authenticated using (exists (
  select 1 from public.profiles p where p.id = auth.uid()
));
drop policy if exists "Admins can publish announcements" on public.announcements;
create policy "Admins can publish announcements" on public.announcements
for insert to authenticated with check (
  author_id = auth.uid()
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
);

-- Realtime needs these tables in the supabase_realtime publication.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then alter publication supabase_realtime add table public.messages; end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'announcements'
  ) then alter publication supabase_realtime add table public.announcements; end if;
end $$;

-- After creating your own account and profile in the app, promote ONE trusted
-- account to admin using the SQL in README.md. Do not expose elevated credentials.
