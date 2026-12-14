-- Best lap per track for the "recordes" feature.
create table if not exists lap_records (
  track_id text primary key,
  best_ms integer not null,
  driver_code text not null default '',
  team_code text not null default '',
  set_at timestamptz not null default now(),
  constraint lap_records_best_ms_range check (best_ms >= 1000 and best_ms <= 3600000)
);
