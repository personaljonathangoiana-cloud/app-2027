-- COMEÇAR TREINO: colunas novas (aditivo, seguro rodar mais de uma vez)
alter table public.workout_session_items add column if not exists sets_done int check (sets_done is null or sets_done between 0 and 50);
alter table public.workout_session_items add column if not exists load_kg numeric(7,2) check (load_kg is null or load_kg between 0 and 2000);
alter table public.workout_session_items add column if not exists reps_done int check (reps_done is null or reps_done between 0 and 3600);
alter table public.workout_session_items add column if not exists is_time boolean not null default false;
alter table public.workout_session_items add column if not exists hr_bpm int check (hr_bpm is null or hr_bpm between 30 and 260);
alter table public.workout_session_items add column if not exists speed text;
alter table public.workout_session_items add column if not exists rpe int check (rpe is null or rpe between 1 and 10);
alter table public.workout_sessions add column if not exists trainer_led boolean not null default false;
alter table public.workout_sessions add column if not exists started_at timestamptz;
create index if not exists workout_session_items_exercise_idx on public.workout_session_items(exercise_id);
