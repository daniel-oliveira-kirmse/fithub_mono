-- FitHub Mono — Schema SQL com Row Level Security (RLS)
-- Execute no SQL Editor do projeto Supabase (100% idempotente)

create extension if not exists pgcrypto;

-- 1. Agenda semanal por usuário
create table if not exists public.user_schedules (
  user_id uuid references auth.users on delete cascade primary key,
  schedule_map jsonb not null default '{"0":"REST","1":"A","2":"B","3":"C","4":"REST","5":"UPPER","6":"LOWER"}'::jsonb,
  updated_at timestamptz default now(),
  constraint user_schedules_map_valid check (
    jsonb_typeof(schedule_map) = 'object' and pg_column_size(schedule_map) <= 4096
  )
);

-- 2. Treinos semanais personalizados por usuário (planos semanais, divisões, descansos e cargas)
create table if not exists public.user_workouts (
  user_id uuid references auth.users on delete cascade primary key,
  workouts_map jsonb not null,
  updated_at timestamptz default now(),
  constraint user_workouts_map_valid check (
    jsonb_typeof(workouts_map) = 'object' and pg_column_size(workouts_map) <= 262144
  )
);

-- 3. Logs de presença / falta / descanso
create table if not exists public.attendance_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  log_date date not null,
  workout_code text not null check (char_length(workout_code) between 1 and 32),
  status text not null check (status in ('completed', 'missed', 'rest')),
  notes text check (notes is null or char_length(notes) <= 1000),
  tonnage_kg numeric default 0 check (tonnage_kg >= 0 and tonnage_kg <= 20000000),
  created_at timestamptz default now(),
  unique(user_id, log_date)
);

-- 4. Snapshot de cargas e séries por exercício
create table if not exists public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  log_date date not null,
  workout_code text not null check (char_length(workout_code) between 1 and 32),
  exercise_id text not null check (char_length(exercise_id) between 1 and 160),
  exercise_name text not null check (char_length(exercise_name) between 1 and 120),
  muscle_group text not null check (char_length(muscle_group) between 1 and 60),
  work_weight_kg numeric not null check (work_weight_kg >= 0 and work_weight_kg <= 2000),
  reps_performed integer not null default 8 check (reps_performed >= 0 and reps_performed <= 1000),
  sets_performed integer not null default 2 check (sets_performed >= 0 and sets_performed <= 100),
  tonnage_kg numeric generated always as (work_weight_kg * reps_performed * sets_performed) stored,
  created_at timestamptz default now()
);

-- 5. Base de exercícios (sistema + personalizados por usuário)
create table if not exists public.exercise_catalog (
  id text primary key check (char_length(id) between 1 and 160),
  name text not null check (char_length(name) between 1 and 120),
  muscle_group text not null check (char_length(muscle_group) between 1 and 60),
  equipment text not null default 'Máquina' check (char_length(equipment) between 1 and 60),
  default_sets integer not null default 3 check (default_sets >= 1 and default_sets <= 100),
  default_reps integer not null default 10 check (default_reps >= 1 and default_reps <= 1000),
  default_warmup_pct numeric check (default_warmup_pct is null or (default_warmup_pct >= 0 and default_warmup_pct <= 1)),
  default_prep_pct numeric check (default_prep_pct is null or (default_prep_pct >= 0 and default_prep_pct <= 1)),
  is_system boolean not null default true,
  user_id uuid references auth.users on delete cascade,
  created_at timestamptz default now(),
  constraint exercise_catalog_ownership_valid check (
    (is_system = true and user_id is null) or (is_system = false and user_id is not null)
  )
);

-- 6. Evolução de peso corporal por usuário
create table if not exists public.body_weight_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete cascade not null,
  log_date date not null,
  weight_kg numeric not null check (weight_kg >= 20 and weight_kg <= 400),
  notes text check (notes is null or char_length(notes) <= 500),
  created_at timestamptz default now(),
  unique(user_id, log_date)
);

-- Migração idempotente de constraints de segurança para bancos já existentes
do $$
begin
  begin
    alter table public.user_schedules
      add constraint user_schedules_map_valid
      check (jsonb_typeof(schedule_map) = 'object' and pg_column_size(schedule_map) <= 4096);
  exception when duplicate_object then null;
  end;

  begin
    alter table public.user_workouts
      add constraint user_workouts_map_valid
      check (jsonb_typeof(workouts_map) = 'object' and pg_column_size(workouts_map) <= 262144);
  exception when duplicate_object then null;
  end;

  begin
    alter table public.attendance_logs
      add constraint attendance_logs_bounds_valid
      check (
        char_length(workout_code) between 1 and 32
        and (notes is null or char_length(notes) <= 1000)
        and tonnage_kg >= 0 and tonnage_kg <= 20000000
      );
  exception when duplicate_object then null;
  end;

  begin
    alter table public.exercise_logs
      add constraint exercise_logs_bounds_valid
      check (
        char_length(workout_code) between 1 and 32
        and char_length(exercise_id) between 1 and 160
        and char_length(exercise_name) between 1 and 120
        and char_length(muscle_group) between 1 and 60
        and work_weight_kg >= 0 and work_weight_kg <= 2000
        and reps_performed >= 0 and reps_performed <= 1000
        and sets_performed >= 0 and sets_performed <= 100
      );
  exception when duplicate_object then null;
  end;

  begin
    alter table public.exercise_catalog
      add constraint exercise_catalog_bounds_valid
      check (
        char_length(id) between 1 and 160
        and char_length(name) between 1 and 120
        and char_length(muscle_group) between 1 and 60
        and char_length(equipment) between 1 and 60
        and default_sets >= 1 and default_sets <= 100
        and default_reps >= 1 and default_reps <= 1000
      );
  exception when duplicate_object then null;
  end;

  begin
    alter table public.exercise_catalog
      add constraint exercise_catalog_ownership_valid
      check ((is_system = true and user_id is null) or (is_system = false and user_id is not null));
  exception when duplicate_object then null;
  end;

  begin
    alter table public.body_weight_logs
      add constraint body_weight_logs_bounds_valid
      check (
        weight_kg >= 20 and weight_kg <= 400
        and (notes is null or char_length(notes) <= 500)
      );
  exception when duplicate_object then null;
  end;
end $$;

create index if not exists idx_attendance_logs_user_date
  on public.attendance_logs (user_id, log_date desc);

create index if not exists idx_exercise_logs_user_date
  on public.exercise_logs (user_id, log_date desc);

create index if not exists idx_exercise_logs_user_exercise
  on public.exercise_logs (user_id, exercise_id, log_date asc);

create index if not exists idx_exercise_catalog_muscle_group
  on public.exercise_catalog (muscle_group);

create index if not exists idx_exercise_catalog_user_id
  on public.exercise_catalog (user_id);

create index if not exists idx_body_weight_logs_user_date
  on public.body_weight_logs (user_id, log_date asc);

-- Ativar Row Level Security (RLS)
alter table public.user_schedules enable row level security;
alter table public.user_workouts enable row level security;
alter table public.attendance_logs enable row level security;
alter table public.exercise_logs enable row level security;
alter table public.exercise_catalog enable row level security;
alter table public.body_weight_logs enable row level security;

-- Políticas de segurança estritas (auth.uid() = user_id)
drop policy if exists "user_schedules_owner_all" on public.user_schedules;
create policy "user_schedules_owner_all"
  on public.user_schedules
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "user_workouts_owner_all" on public.user_workouts;
create policy "user_workouts_owner_all"
  on public.user_workouts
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

drop policy if exists "body_weight_logs_owner_all" on public.body_weight_logs;
create policy "body_weight_logs_owner_all"
  on public.body_weight_logs
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "exercise_catalog_read_system_or_owner" on public.exercise_catalog;
create policy "exercise_catalog_read_system_or_owner"
  on public.exercise_catalog
  for select
  using (is_system = true or auth.uid() = user_id);

drop policy if exists "exercise_catalog_insert_owner" on public.exercise_catalog;
create policy "exercise_catalog_insert_owner"
  on public.exercise_catalog
  for insert
  with check (is_system = false and auth.uid() = user_id);

drop policy if exists "exercise_catalog_update_owner" on public.exercise_catalog;
create policy "exercise_catalog_update_owner"
  on public.exercise_catalog
  for update
  using (is_system = false and auth.uid() = user_id)
  with check (is_system = false and auth.uid() = user_id);

drop policy if exists "exercise_catalog_delete_owner" on public.exercise_catalog;
create policy "exercise_catalog_delete_owner"
  on public.exercise_catalog
  for delete
  using (is_system = false and auth.uid() = user_id);

-- Seed inicial da base de exercícios do sistema (128 exercícios)
insert into public.exercise_catalog (
  id,
  name,
  muscle_group,
  equipment,
  default_sets,
  default_reps,
  default_warmup_pct,
  default_prep_pct,
  is_system,
  user_id
)
values
  ('voador', 'Voador', 'Peito', 'Máquina', 2, 8, 0.35, 0.8, true, null),
  ('supino-reto-maquina', 'Supino Reto na Máquina', 'Peito', 'Máquina', 2, 8, null, 0.75, true, null),
  ('supino-inclinado-halteres', 'Supino Inclinado com Halteres', 'Peito', 'Halteres', 3, 8, null, null, true, null),
  ('cross-over', 'Cross Over', 'Peito', 'Polia / Cabo', 2, 10, 0.35, 0.8, true, null),
  ('supino-reto-barra', 'Supino Reto com Barra', 'Peito', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('supino-reto-halteres', 'Supino Reto com Halteres', 'Peito', 'Halteres', 3, 8, null, 0.75, true, null),
  ('supino-inclinado-barra', 'Supino Inclinado com Barra', 'Peito', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('supino-inclinado-maquina', 'Supino Inclinado na Máquina', 'Peito', 'Máquina', 3, 10, null, 0.75, true, null),
  ('supino-inclinado-smith', 'Supino Inclinado no Smith', 'Peito', 'Smith', 3, 8, null, 0.75, true, null),
  ('supino-declinado-barra', 'Supino Declinado com Barra', 'Peito', 'Barra', 3, 10, null, null, true, null),
  ('crucifixo-reto-halteres', 'Crucifixo Reto com Halteres', 'Peito', 'Halteres', 3, 12, null, null, true, null),
  ('cross-over-baixo', 'Cross Over Polia Baixa', 'Peito', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('flexao-de-bracos', 'Flexão de Braços', 'Peito', 'Peso Corporal', 3, 15, null, null, true, null),
  ('mergulho-paralelas-peito', 'Mergulho nas Paralelas (Peito)', 'Peito', 'Peso Corporal', 3, 10, null, null, true, null),
  ('puxada-neutra-aberta', 'Puxada Neutra Aberta', 'Costas', 'Polia / Cabo', 2, 8, 0.3, 0.8, true, null),
  ('puxada-pronada', 'Puxada Pronada', 'Costas', 'Polia / Cabo', 2, 10, 0.35, 0.8, true, null),
  ('puxada-supinada', 'Puxada Supinada', 'Costas', 'Polia / Cabo', 3, 10, null, null, true, null),
  ('puxada-triangulo', 'Puxada com Triângulo', 'Costas', 'Polia / Cabo', 3, 10, null, 0.75, true, null),
  ('remada-cavalinho-aberta', 'Remada Cavalinho Aberta', 'Costas', 'Máquina', 2, 8, null, 0.75, true, null),
  ('remada-baixa-neutra', 'Remada Baixa Neutra', 'Costas', 'Polia / Cabo', 3, 8, null, null, true, null),
  ('remada-baixa', 'Remada Baixa', 'Costas', 'Polia / Cabo', 2, 10, 0.35, 0.8, true, null),
  ('pulldown-polia-corda', 'Pulldown Polia com Corda', 'Costas', 'Polia / Cabo', 3, 10, null, null, true, null),
  ('remada-curvada-barra', 'Remada Curvada com Barra', 'Costas', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('remada-unilateral-serrote', 'Remada Unilateral (Serrote)', 'Costas', 'Halteres', 3, 10, null, null, true, null),
  ('remada-articulada-maquina', 'Remada Articulada na Máquina', 'Costas', 'Máquina', 3, 10, null, 0.75, true, null),
  ('remada-cavalinho-livre', 'Remada Cavalinho na Barra T', 'Costas', 'Barra', 3, 8, null, 0.75, true, null),
  ('barra-fixa-pronada', 'Barra Fixa Pronada', 'Costas', 'Peso Corporal', 3, 8, null, null, true, null),
  ('barra-fixa-supinada', 'Barra Fixa Supinada (Chin-Up)', 'Costas', 'Peso Corporal', 3, 8, null, null, true, null),
  ('levantamento-terra-convencional', 'Levantamento Terra Convencional', 'Costas', 'Barra', 3, 5, 0.4, 0.8, true, null),
  ('extensao-lombar-banco', 'Extensão Lombar no Banco', 'Costas', 'Peso Corporal', 3, 15, null, null, true, null),
  ('desenvolvimento-maquina', 'Desenvolvimento Máquina', 'Ombros', 'Máquina', 3, 8, null, null, true, null),
  ('elevacao-lateral', 'Elevação Lateral', 'Ombros', 'Halteres', 3, 10, null, null, true, null),
  ('crucifixo-inverso', 'Crucifixo Inverso', 'Ombros', 'Máquina', 3, 10, null, null, true, null),
  ('desenvolvimento-halteres', 'Desenvolvimento com Halteres', 'Ombros', 'Halteres', 3, 8, 0.35, 0.75, true, null),
  ('desenvolvimento-militar-barra', 'Desenvolvimento Militar com Barra', 'Ombros', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('desenvolvimento-arnold', 'Desenvolvimento Arnold', 'Ombros', 'Halteres', 3, 10, null, null, true, null),
  ('desenvolvimento-smith', 'Desenvolvimento no Smith', 'Ombros', 'Smith', 3, 8, null, 0.75, true, null),
  ('elevacao-lateral-polia', 'Elevação Lateral na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('elevacao-lateral-maquina', 'Elevação Lateral na Máquina', 'Ombros', 'Máquina', 3, 12, null, null, true, null),
  ('elevacao-frontal-halteres', 'Elevação Frontal com Halteres', 'Ombros', 'Halteres', 3, 12, null, null, true, null),
  ('elevacao-frontal-polia', 'Elevação Frontal na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('crucifixo-inverso-polia', 'Crucifixo Inverso na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('face-pull-corda', 'Face Pull com Corda', 'Ombros', 'Polia / Cabo', 3, 15, null, null, true, null),
  ('encolhimento-ombros-halteres', 'Encolhimento de Ombros com Halteres', 'Ombros', 'Halteres', 3, 12, null, null, true, null),
  ('remada-alta-polia', 'Remada Alta na Polia', 'Ombros', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('biceps-banco-scott', 'Bíceps Banco Scott', 'Bíceps', 'Barra', 3, 10, null, null, true, null),
  ('biceps-bayesian', 'Bíceps Bayesian', 'Bíceps', 'Polia / Cabo', 3, 10, 0.35, 0.8, true, null),
  ('rosca-direta-barra-w', 'Rosca Direta Barra W', 'Bíceps', 'Barra', 3, 10, null, 0.75, true, null),
  ('rosca-direta-barra-reta', 'Rosca Direta Barra Reta', 'Bíceps', 'Barra', 3, 10, null, 0.75, true, null),
  ('rosca-alternada-halteres', 'Rosca Alternada com Halteres', 'Bíceps', 'Halteres', 3, 10, null, null, true, null),
  ('rosca-martelo-halteres', 'Rosca Martelo com Halteres', 'Bíceps', 'Halteres', 3, 10, null, null, true, null),
  ('rosca-martelo-corda', 'Rosca Martelo na Polia com Corda', 'Bíceps', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('rosca-inclinada-halteres', 'Rosca Inclinada com Halteres', 'Bíceps', 'Halteres', 3, 10, null, null, true, null),
  ('rosca-concentrada', 'Rosca Concentrada', 'Bíceps', 'Halteres', 3, 12, null, null, true, null),
  ('rosca-scott-maquina', 'Rosca Scott na Máquina', 'Bíceps', 'Máquina', 3, 10, null, null, true, null),
  ('rosca-aranha-barra', 'Rosca Aranha (Spider Curl)', 'Bíceps', 'Barra', 3, 12, null, null, true, null),
  ('triceps-pulley', 'Tríceps Pulley', 'Tríceps', 'Polia / Cabo', 3, 10, null, null, true, null),
  ('triceps-frances', 'Tríceps Francês', 'Tríceps', 'Halteres', 3, 10, null, null, true, null),
  ('triceps-frances-polia', 'Tríceps Francês na Polia', 'Tríceps', 'Polia / Cabo', 2, 10, null, 0.75, true, null),
  ('triceps-corda-polia', 'Tríceps Corda na Polia', 'Tríceps', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('triceps-testa-barra-w', 'Tríceps Testa com Barra W', 'Tríceps', 'Barra', 3, 10, null, 0.75, true, null),
  ('triceps-testa-halteres', 'Tríceps Testa com Halteres', 'Tríceps', 'Halteres', 3, 10, null, null, true, null),
  ('triceps-coice-polia', 'Tríceps Coice na Polia', 'Tríceps', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('triceps-maquina-mergulho', 'Tríceps Mergulho na Máquina', 'Tríceps', 'Máquina', 3, 10, null, null, true, null),
  ('mergulho-paralelas-triceps', 'Mergulho nas Paralelas (Tríceps)', 'Tríceps', 'Peso Corporal', 3, 10, null, null, true, null),
  ('supino-fechado-barra', 'Supino Fechado com Barra', 'Tríceps', 'Barra', 3, 8, null, 0.75, true, null),
  ('triceps-unilateral-polia', 'Tríceps Unilateral na Polia', 'Tríceps', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('rosca-inversa-barra', 'Rosca Inversa com Barra', 'Antebraço', 'Barra', 3, 12, null, null, true, null),
  ('rosca-punho-barra', 'Rosca Punho com Barra', 'Antebraço', 'Barra', 3, 15, null, null, true, null),
  ('rosca-punho-inversa', 'Rosca Punho Inversa', 'Antebraço', 'Barra', 3, 15, null, null, true, null),
  ('caminhada-fazendeiro', 'Caminhada do Fazendeiro (Farmer Walk)', 'Antebraço', 'Halteres', 3, 30, null, null, true, null),
  ('rolo-de-punho', 'Rolo de Punho (Wrist Roller)', 'Antebraço', 'Livre / Acessório', 3, 12, null, null, true, null),
  ('cadeira-extensora', 'Cadeira Extensora', 'Quadríceps', 'Máquina', 2, 10, 0.35, 0.8, true, null),
  ('leg-45', 'Leg 45', 'Quadríceps', 'Máquina', 2, 10, null, 0.75, true, null),
  ('agachamento-hack', 'Agachamento Hack', 'Quadríceps', 'Máquina', 2, 10, null, 0.75, true, null),
  ('agachamento-livre-barra', 'Agachamento Livre com Barra', 'Quadríceps', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('agachamento-smith', 'Agachamento no Smith', 'Quadríceps', 'Smith', 3, 10, null, 0.75, true, null),
  ('agachamento-bulgaro', 'Agachamento Búlgaro', 'Quadríceps', 'Halteres', 3, 10, null, null, true, null),
  ('afundo-halteres', 'Afundo com Halteres', 'Quadríceps', 'Halteres', 3, 10, null, null, true, null),
  ('passada-caminhando', 'Passada Caminhando', 'Quadríceps', 'Halteres', 3, 12, null, null, true, null),
  ('agachamento-frontal-barra', 'Agachamento Frontal com Barra', 'Quadríceps', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('agachamento-goblet', 'Agachamento Goblet com Halter', 'Quadríceps', 'Halteres', 3, 12, null, null, true, null),
  ('leg-press-horizontal', 'Leg Press Horizontal', 'Quadríceps', 'Máquina', 3, 12, null, null, true, null),
  ('agachamento-pendulo', 'Agachamento Pêndulo', 'Quadríceps', 'Máquina', 3, 10, null, 0.75, true, null),
  ('sissy-squat', 'Sissy Squat', 'Quadríceps', 'Peso Corporal', 3, 12, null, null, true, null),
  ('cadeira-extensora-unilateral', 'Cadeira Extensora Unilateral', 'Quadríceps', 'Máquina', 3, 12, null, null, true, null),
  ('mesa-flexora', 'Mesa Flexora', 'Isquiotibiais', 'Máquina', 2, 10, 0.35, 0.8, true, null),
  ('cadeira-flexora', 'Cadeira Flexora', 'Isquiotibiais', 'Máquina', 2, 8, null, 0.75, true, null),
  ('stiff-barra', 'Stiff com Barra', 'Isquiotibiais', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('stiff-halteres', 'Stiff com Halteres', 'Isquiotibiais', 'Halteres', 3, 10, null, 0.75, true, null),
  ('levantamento-terra-romeno', 'Levantamento Terra Romeno (RDL)', 'Isquiotibiais', 'Barra', 3, 8, 0.35, 0.8, true, null),
  ('flexora-em-pe', 'Flexora em Pé Unilateral', 'Isquiotibiais', 'Máquina', 3, 12, null, null, true, null),
  ('nordic-curl', 'Flexão Nórdica (Nordic Curl)', 'Isquiotibiais', 'Peso Corporal', 3, 8, null, null, true, null),
  ('good-morning-barra', 'Good Morning com Barra', 'Isquiotibiais', 'Barra', 3, 10, null, null, true, null),
  ('stiff-smith', 'Stiff no Smith', 'Isquiotibiais', 'Smith', 3, 10, null, null, true, null),
  ('flexao-de-pernas-polia', 'Flexão de Pernas na Polia', 'Isquiotibiais', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('elevacao-pelvica-barra', 'Elevação Pélvica com Barra', 'Glúteos', 'Barra', 3, 10, 0.35, 0.8, true, null),
  ('elevacao-pelvica-maquina', 'Elevação Pélvica na Máquina', 'Glúteos', 'Máquina', 3, 10, null, 0.75, true, null),
  ('elevacao-pelvica-smith', 'Elevação Pélvica no Smith', 'Glúteos', 'Smith', 3, 10, null, 0.75, true, null),
  ('cadeira-abdutora', 'Cadeira Abdutora', 'Glúteos', 'Máquina', 3, 15, null, null, true, null),
  ('gluteo-coice-polia', 'Glúteo Coice na Polia', 'Glúteos', 'Polia / Cabo', 3, 12, null, null, true, null),
  ('abducao-quadril-polia', 'Abdução de Quadril na Polia', 'Glúteos', 'Polia / Cabo', 3, 15, null, null, true, null),
  ('subida-no-banco', 'Subida no Banco (Step-Up)', 'Glúteos', 'Halteres', 3, 10, null, null, true, null),
  ('agachamento-sumo-halter', 'Agachamento Sumô com Halter', 'Glúteos', 'Halteres', 3, 12, null, null, true, null),
  ('terra-sumo-barra', 'Levantamento Terra Sumô', 'Glúteos', 'Barra', 3, 6, 0.35, 0.8, true, null),
  ('ponte-de-gluteo-unilateral', 'Ponte de Glúteo Unilateral', 'Glúteos', 'Peso Corporal', 3, 12, null, null, true, null),
  ('cadeira-adutora', 'Cadeira Adutora', 'Adutores', 'Máquina', 3, 15, null, null, true, null),
  ('aducao-quadril-polia', 'Adução de Quadril na Polia', 'Adutores', 'Polia / Cabo', 3, 15, null, null, true, null),
  ('agachamento-sumo-barra', 'Agachamento Sumô com Barra', 'Adutores', 'Barra', 3, 10, null, 0.75, true, null),
  ('prancha-copenhagen', 'Prancha Copenhagen', 'Adutores', 'Peso Corporal', 3, 12, null, null, true, null),
  ('panturrilha-pe-leg45', 'Panturrilha em Pé ou no Leg 45', 'Panturrilha', 'Máquina', 4, 15, null, null, true, null),
  ('panturrilha', 'Panturrilha', 'Panturrilha', 'Máquina', 4, 15, null, null, true, null),
  ('panturrilha-em-pe-maquina', 'Panturrilha em Pé na Máquina', 'Panturrilha', 'Máquina', 4, 15, null, null, true, null),
  ('panturrilha-sentado', 'Panturrilha Sentado (Gêmeos/Sóleo)', 'Panturrilha', 'Máquina', 4, 15, null, null, true, null),
  ('panturrilha-no-leg-45', 'Panturrilha no Leg 45', 'Panturrilha', 'Máquina', 4, 15, null, null, true, null),
  ('panturrilha-smith', 'Panturrilha no Smith', 'Panturrilha', 'Smith', 4, 15, null, null, true, null),
  ('panturrilha-unilateral-halter', 'Panturrilha Unilateral com Halter', 'Panturrilha', 'Halteres', 3, 15, null, null, true, null),
  ('abs', 'ABS', 'Abdômen', 'Livre / Acessório', 3, 15, null, null, true, null),
  ('abdominal-infra-barra-fixa', 'Abdominal Infra na Barra Fixa', 'Abdômen', 'Peso Corporal', 3, 12, null, null, true, null),
  ('abdominal-supra-polia', 'Abdominal Supra na Polia (Crunch)', 'Abdômen', 'Polia / Cabo', 3, 15, null, null, true, null),
  ('abdominal-maquina', 'Abdominal na Máquina', 'Abdômen', 'Máquina', 3, 15, null, null, true, null),
  ('prancha-isometrica', 'Prancha Isométrica', 'Abdômen', 'Peso Corporal', 3, 45, null, null, true, null),
  ('prancha-lateral', 'Prancha Lateral', 'Abdômen', 'Peso Corporal', 3, 30, null, null, true, null),
  ('roda-abdominal', 'Roda Abdominal (Ab Wheel)', 'Abdômen', 'Livre / Acessório', 3, 12, null, null, true, null),
  ('abdominal-bicicleta', 'Abdominal Bicicleta', 'Abdômen', 'Peso Corporal', 3, 20, null, null, true, null),
  ('russian-twist', 'Rotação Russa (Russian Twist)', 'Abdômen', 'Livre / Acessório', 3, 20, null, null, true, null),
  ('elevacao-pernas-paralelas', 'Elevação de Pernas nas Paralelas', 'Abdômen', 'Peso Corporal', 3, 12, null, null, true, null),
  ('abdominal-remador', 'Abdominal Remador', 'Abdômen', 'Peso Corporal', 3, 15, null, null, true, null)
on conflict (id) do update set
  name = excluded.name,
  muscle_group = excluded.muscle_group,
  equipment = excluded.equipment,
  default_sets = excluded.default_sets,
  default_reps = excluded.default_reps,
  default_warmup_pct = excluded.default_warmup_pct,
  default_prep_pct = excluded.default_prep_pct,
  is_system = excluded.is_system;
