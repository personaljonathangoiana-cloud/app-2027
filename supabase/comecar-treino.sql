-- COMEÇAR TREINO: colunas novas (aditivo, seguro rodar mais de uma vez)
alter table public.workout_session_items add column if not exists sets_done int check (sets_done is null or sets_done between 0 and 50);
alter table public.workout_session_items add column if not exists load_kg numeric(7,2) check (load_kg is null or load_kg between 0 and 2000);
alter table public.workout_session_items add column if not exists reps_done int check (reps_done is null or reps_done between 0 and 3600);
alter table public.workout_session_items add column if not exists is_time boolean not null default false;
alter table public.workout_session_items add column if not exists hr_bpm int check (hr_bpm is null or hr_bpm between 1 and 400);
alter table public.workout_session_items add column if not exists speed text;
alter table public.workout_session_items add column if not exists rpe int check (rpe is null or rpe between 1 and 10);
alter table public.workout_sessions add column if not exists trainer_led boolean not null default false;
alter table public.workout_sessions add column if not exists started_at timestamptz;
create index if not exists workout_session_items_exercise_idx on public.workout_session_items(exercise_id);

-- HTZ prescrito na ficha (frequência da eletroestimulação, em Hz) e valores prescritos preservados em cada treino realizado
alter table public.workout_plan_items add column if not exists hz text;
alter table public.workout_session_items add column if not exists planned_sets int;
alter table public.workout_session_items add column if not exists planned_reps text;
alter table public.workout_session_items add column if not exists planned_load text;
alter table public.workout_session_items add column if not exists planned_rest int;
alter table public.workout_session_items add column if not exists planned_hz text;

-- Check-in do aluno (presença) feito ao começar o treino
create table if not exists public.student_checkins (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete cascade,
 admin_id uuid references auth.users(id) on delete cascade,
 plan_id uuid references public.workout_plans(id) on delete set null,
 session_id uuid references public.workout_sessions(id) on delete set null,
 checked_in_at timestamptz not null default now()
);
create index if not exists student_checkins_student_idx on public.student_checkins(student_id, checked_in_at desc);
alter table public.student_checkins enable row level security;
drop policy if exists "admin manages checkins" on public.student_checkins;
create policy "admin manages checkins" on public.student_checkins for all
 using (public.owns_student(student_id)) with check (public.owns_student(student_id));
