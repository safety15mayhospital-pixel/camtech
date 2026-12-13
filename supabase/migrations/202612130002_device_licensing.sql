-- CamTech device licensing foundation
-- Device activation and license administration must be performed by a trusted server
-- using the Supabase service-role key. Never expose that key in web/mobile/desktop clients.
begin;

create table if not exists public.camtech_device_licenses (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.camtech_companies(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','active','suspended','expired')),
  included_devices integer not null default 1 check (included_devices >= 1),
  paid_extra_devices integer not null default 0 check (paid_extra_devices >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint camtech_license_dates check (expires_at is null or starts_at is null or expires_at > starts_at)
);

create table if not exists public.camtech_licensed_devices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.camtech_companies(id) on delete cascade,
  -- Store only a server-generated HMAC/hash of the device identifier, never raw hardware IDs.
  device_fingerprint_hash text not null check (length(device_fingerprint_hash) between 32 and 256),
  device_label text not null default 'جهاز',
  platform text not null default 'unknown' check (platform in ('windows','android','ios','web','unknown')),
  status text not null default 'pending' check (status in ('pending','active','rejected','revoked')),
  requested_at timestamptz not null default now(),
  activated_at timestamptz,
  last_seen_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, device_fingerprint_hash)
);

create index if not exists camtech_devices_company_status_idx
  on public.camtech_licensed_devices(company_id, status);
create index if not exists camtech_devices_last_seen_idx
  on public.camtech_licensed_devices(company_id, last_seen_at desc);

alter table public.camtech_device_licenses enable row level security;
alter table public.camtech_licensed_devices enable row level security;

-- Deliberately no authenticated/anon policies: end-user clients cannot grant seats,
-- approve devices, or revoke licenses. Trusted server functions use service_role.
revoke all on public.camtech_device_licenses, public.camtech_licensed_devices from anon, authenticated;
grant all on public.camtech_device_licenses, public.camtech_licensed_devices to service_role;

commit;
