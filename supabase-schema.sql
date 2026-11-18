-- FitHub Mono — Schema SQL com Row Level Security (RLS)
-- Execute no SQL Editor do projeto Supabase

create extension if not exists pgcrypto;

-- 1. Agenda semanal por usuário
create table if not exists public.user_schedules (
  user_id uuid references auth.users on delete cascade primary key,
  schedule_map jsonb not null default '{"0":"REST","1":"A","2":"B","3":"C","4":"REST","5":"UPPER","6":"LOWER"}'::jsonb,
  updated_at timestamptz default now()
);

-- 2. Logs de presença / falta / descanso
create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  log_date date not null,
  workout_code text not null,
  status text not null check (status in ('completed', 'missed', 'rest')),
  notes text,
  tonnage_kg numeric default 0,
  created_at timestamptz default now(),
  unique(user_id, log_date)
);

-- 3. Snapshot de cargas e séries por exercício
create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  log_date date not null,
  workout_code text not null,
  exercise_id text not null,
  exercise_name text not null,
  muscle_group text not null,
  work_weight_kg numeric not null check (work_weight_kg >= 0),
  reps_performed integer not null default 8 check (reps_performed >= 0),
  sets_performed integer not null default 2 check (sets_performed >= 0),
  tonnage_kg numeric generated always as (work_weight_kg * reps_performed * sets_performed) stored,
  created_at timestamptz default now()
);

create index if not exists idx_attendance_logs_user_date
  on public.attendance_logs (user_id, log_date desc);

create index if not exists idx_exercise_logs_user_date
  on public.exercise_logs (user_id, log_date desc);

create index if not exists idx_exercise_logs_user_exercise
  on public.exercise_logs (user_id, exercise_id, log_date asc);

-- Ativar Row Level Security (RLS)
alter table public.user_schedules enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.exercise_logs enable row level security;

-- Políticas de segurança estritas (auth.uid() = user_id para ALL)
drop policy if exists "user_schedules_owner_all" on public.user_schedules;
create policy "user_schedules_owner_all"
  on public.user_schedules
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "attendance_logs_owner_all" on public.attendance_logs;
create policy "attendance_logs_owner_all"
  on public.attendance_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "exercise_logs_owner_all" on public.exercise_logs;
  create policy "exercise_logs_owner_all"
  on public.exercise_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
