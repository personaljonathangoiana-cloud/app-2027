-- =====================================================================
-- JG Personal Trainer — esquema completo do banco (Supabase / Postgres)
-- Execute TODO este arquivo no SQL Editor do Supabase.
-- Pode ser executado em um projeto novo ou por cima do esquema inicial:
-- os comandos usam "if not exists" / "drop policy if exists".
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Configurações do personal (marca, meta, banner)
-- ---------------------------------------------------------------------
create table if not exists public.trainer_settings (
 admin_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Jonathan',
 brand_name text not null default 'Jonathan Goiana',
 brand_subtitle text not null default 'Personal Trainer',
 motto text not null default 'Disciplina é o que conecta você aos seus objetivos.',
 monthly_goal numeric(10,2) not null default 20000,
 whatsapp text,
 hero_image_url text,
 updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Alunos
-- ---------------------------------------------------------------------
create table if not exists public.students (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 full_name text not null,
 birth_date date,
 phone text,
 email text,
 start_date date default current_date,
 goals text,
 notes text,
 restrictions text,
 monthly_fee numeric(10,2) default 0,
 due_day int check (due_day between 1 and 31),
 status text not null default 'active' check(status in ('active','inactive')),
 created_at timestamptz not null default now()
);
alter table public.students add column if not exists updated_at timestamptz not null default now();
create index if not exists students_admin_idx on public.students(admin_id, status);

-- Códigos de acesso do aluno. O código é guardado apenas como HMAC-SHA256
-- (calculado no servidor com STUDENT_SESSION_SECRET). Nunca em texto puro.
create table if not exists public.student_access_codes (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete cascade,
 admin_id uuid not null references auth.users(id) on delete cascade,
 code_hash text not null,
 active boolean not null default true,
 created_at timestamptz not null default now(),
 revoked_at timestamptz
);
alter table public.student_access_codes add column if not exists code_hint text;
alter table public.student_access_codes add column if not exists last_used_at timestamptz;
create unique index if not exists student_access_codes_hash_uidx on public.student_access_codes(code_hash);
create index if not exists student_access_codes_student_idx on public.student_access_codes(student_id, active);

-- Sessões do aluno (cookie HttpOnly). Guarda apenas o hash do token.
create table if not exists public.student_sessions (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete cascade,
 admin_id uuid not null references auth.users(id) on delete cascade,
 token_hash text not null unique,
 user_agent text,
 created_at timestamptz not null default now(),
 last_seen_at timestamptz not null default now(),
 expires_at timestamptz not null,
 revoked_at timestamptz
);
create index if not exists student_sessions_student_idx on public.student_sessions(student_id);

-- Tentativas de acesso por código (rate limiting). IP guardado apenas como hash.
create table if not exists public.access_attempts (
 id bigserial primary key,
 ip_hash text not null,
 success boolean not null default false,
 created_at timestamptz not null default now()
);
create index if not exists access_attempts_ip_idx on public.access_attempts(ip_hash, created_at desc);

-- ---------------------------------------------------------------------
-- Exercícios e fichas de treino
-- ---------------------------------------------------------------------
create table if not exists public.exercises (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 name text not null,
 description text,
 video_path text,
 primary_muscles text[] default '{}',
 secondary_muscles text[] default '{}',
 equipment text,
 category text,
 created_at timestamptz default now()
);
alter table public.exercises add column if not exists stabilizer_muscles text[] default '{}';
alter table public.exercises add column if not exists video_url text;
create index if not exists exercises_admin_idx on public.exercises(admin_id, name);

create table if not exists public.workout_plans (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 name text not null,
 weekday text,
 notes text,
 active boolean default true,
 created_at timestamptz default now()
);
alter table public.workout_plans add column if not exists focus text default 'hipertrofia';
alter table public.workout_plans add column if not exists sort_order int default 0;
create index if not exists workout_plans_student_idx on public.workout_plans(student_id, active);

create table if not exists public.workout_plan_items (
 id uuid primary key default gen_random_uuid(),
 plan_id uuid not null references public.workout_plans(id) on delete cascade,
 exercise_id uuid not null references public.exercises(id) on delete restrict,
 sort_order int default 0,
 sets int,
 reps text,
 suggested_load text,
 rest_seconds int,
 instructions text,
 created_at timestamptz default now()
);
create index if not exists workout_plan_items_plan_idx on public.workout_plan_items(plan_id, sort_order);

create table if not exists public.workout_sessions (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete cascade,
 plan_id uuid references public.workout_plans(id) on delete set null,
 completed_at timestamptz default now(),
 notes text
);
alter table public.workout_sessions add column if not exists admin_id uuid references auth.users(id) on delete cascade;
alter table public.workout_sessions add column if not exists plan_name text;
alter table public.workout_sessions add column if not exists duration_minutes int;
alter table public.workout_sessions add column if not exists effort int check (effort between 1 and 10);
create index if not exists workout_sessions_student_idx on public.workout_sessions(student_id, completed_at desc);
create index if not exists workout_sessions_admin_idx on public.workout_sessions(admin_id, completed_at desc);

create table if not exists public.workout_session_items (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references public.workout_sessions(id) on delete cascade,
 exercise_id uuid references public.exercises(id) on delete set null,
 completed boolean default false,
 actual_load text,
 actual_reps text,
 notes text
);
alter table public.workout_session_items add column if not exists exercise_name text;

-- ---------------------------------------------------------------------
-- Financeiro, agenda, avaliações, comunicação
-- ---------------------------------------------------------------------
create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 amount numeric(10,2) not null check(amount >= 0),
 due_at date,
 paid_at timestamptz,
 payment_method text,
 status text not null default 'pending' check(status in ('pending','paid','overdue','cancelled')),
 notes text,
 created_at timestamptz default now()
);
alter table public.payments add column if not exists reference_month date;
create unique index if not exists payments_student_month_uidx on public.payments(student_id, reference_month) where reference_month is not null;
create index if not exists payments_admin_idx on public.payments(admin_id, due_at);

create table if not exists public.appointments (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 starts_at timestamptz not null,
 ends_at timestamptz,
 category text,
 status text not null default 'confirmed' check(status in ('confirmed','cancelled','completed')),
 notes text,
 created_at timestamptz default now()
);
alter table public.appointments add column if not exists location text;
create index if not exists appointments_admin_idx on public.appointments(admin_id, starts_at);

create table if not exists public.physical_assessments (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 assessed_at date not null default current_date,
 weight_kg numeric(6,2),
 height_cm numeric(6,2),
 body_fat_percent numeric(5,2),
 measurements jsonb default '{}',
 photo_paths text[] default '{}',
 notes text,
 created_at timestamptz default now()
);
create index if not exists physical_assessments_student_idx on public.physical_assessments(student_id, assessed_at);

create table if not exists public.announcements (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid references public.students(id) on delete cascade,
 title text not null,
 body text not null,
 created_at timestamptz default now()
);

create table if not exists public.messages (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 sender text not null check (sender in ('trainer','student')),
 body text not null check (char_length(body) between 1 and 2000),
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index if not exists messages_student_idx on public.messages(student_id, created_at);
create index if not exists messages_admin_unread_idx on public.messages(admin_id, sender, read_at);

-- ---------------------------------------------------------------------
-- RLS — o personal só enxerga e altera os próprios registros.
-- O aluno NUNCA acessa o banco direto: tudo passa pelo servidor,
-- que valida a sessão do aluno e usa a chave service_role.
-- ---------------------------------------------------------------------
alter table public.trainer_settings enable row level security;
alter table public.students enable row level security;
alter table public.student_access_codes enable row level security;
alter table public.student_sessions enable row level security;
alter table public.access_attempts enable row level security;
alter table public.exercises enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_plan_items enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.workout_session_items enable row level security;
alter table public.payments enable row level security;
alter table public.appointments enable row level security;
alter table public.physical_assessments enable row level security;
alter table public.announcements enable row level security;
alter table public.messages enable row level security;

-- Função auxiliar: o aluno pertence ao personal logado?
create or replace function public.owns_student(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
 select exists(select 1 from public.students s where s.id = sid and s.admin_id = auth.uid());
$$;

drop policy if exists "admin manages own settings" on public.trainer_settings;
create policy "admin manages own settings" on public.trainer_settings for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid());

drop policy if exists "admin manages own students" on public.students;
create policy "admin manages own students" on public.students for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid());

drop policy if exists "admin manages own access codes" on public.student_access_codes;
create policy "admin manages own access codes" on public.student_access_codes for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and public.owns_student(student_id));

drop policy if exists "admin reads own student sessions" on public.student_sessions;
create policy "admin reads own student sessions" on public.student_sessions for select using (admin_id = auth.uid());
drop policy if exists "admin revokes own student sessions" on public.student_sessions;
create policy "admin revokes own student sessions" on public.student_sessions for update
 using (admin_id = auth.uid()) with check (admin_id = auth.uid());
-- access_attempts: sem políticas => somente service_role.

drop policy if exists "admin manages own exercises" on public.exercises;
create policy "admin manages own exercises" on public.exercises for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid());

drop policy if exists "admin manages own plans" on public.workout_plans;
create policy "admin manages own plans" on public.workout_plans for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and public.owns_student(student_id));

drop policy if exists "admin manages plan items" on public.workout_plan_items;
create policy "admin manages plan items" on public.workout_plan_items for all using (
 exists(select 1 from public.workout_plans p where p.id = plan_id and p.admin_id = auth.uid())
) with check (
 exists(select 1 from public.workout_plans p where p.id = plan_id and p.admin_id = auth.uid())
 and exists(select 1 from public.exercises e where e.id = exercise_id and e.admin_id = auth.uid())
);

drop policy if exists "admin manages sessions" on public.workout_sessions;
create policy "admin manages sessions" on public.workout_sessions for all
 using (public.owns_student(student_id)) with check (public.owns_student(student_id));

drop policy if exists "admin manages session items" on public.workout_session_items;
create policy "admin manages session items" on public.workout_session_items for all using (
 exists(select 1 from public.workout_sessions s where s.id = session_id and public.owns_student(s.student_id))
) with check (
 exists(select 1 from public.workout_sessions s where s.id = session_id and public.owns_student(s.student_id))
);

drop policy if exists "admin manages payments" on public.payments;
create policy "admin manages payments" on public.payments for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and public.owns_student(student_id));

drop policy if exists "admin manages appointments" on public.appointments;
create policy "admin manages appointments" on public.appointments for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and public.owns_student(student_id));

drop policy if exists "admin manages assessments" on public.physical_assessments;
create policy "admin manages assessments" on public.physical_assessments for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and public.owns_student(student_id));

drop policy if exists "admin manages announcements" on public.announcements;
create policy "admin manages announcements" on public.announcements for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and (student_id is null or public.owns_student(student_id)));

drop policy if exists "admin manages messages" on public.messages;
create policy "admin manages messages" on public.messages for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid() and public.owns_student(student_id));

-- A validação antiga (bcrypt em SQL) foi substituída pela validação no servidor.
drop function if exists public.verify_student_access_code(text);

-- ---------------------------------------------------------------------
-- Storage: buckets e políticas
--   exercise-videos  (privado)  vídeos demonstrativos — até 50 MB
--   student-progress (privado)  fotos de avaliação — até 10 MB
--   branding         (público)  foto do banner do painel — até 5 MB
-- Cada arquivo fica numa pasta com o id do personal: <admin_id>/arquivo
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('exercise-videos','exercise-videos', false, 52428800, array['video/mp4','video/quicktime','video/webm']),
 ('student-progress','student-progress', false, 10485760, array['image/jpeg','image/png','image/webp']),
 ('branding','branding', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
 file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "trainer reads own files" on storage.objects;
create policy "trainer reads own files" on storage.objects for select to authenticated using (
 bucket_id in ('exercise-videos','student-progress','branding') and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists "trainer uploads own files" on storage.objects;
create policy "trainer uploads own files" on storage.objects for insert to authenticated with check (
 bucket_id in ('exercise-videos','student-progress','branding') and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists "trainer updates own files" on storage.objects;
create policy "trainer updates own files" on storage.objects for update to authenticated using (
 bucket_id in ('exercise-videos','student-progress','branding') and (storage.foldername(name))[1] = auth.uid()::text
);
drop policy if exists "trainer deletes own files" on storage.objects;
create policy "trainer deletes own files" on storage.objects for delete to authenticated using (
 bucket_id in ('exercise-videos','student-progress','branding') and (storage.foldername(name))[1] = auth.uid()::text
);

-- Limpeza periódica opcional (rode de vez em quando, ou agende com pg_cron):
-- delete from public.access_attempts where created_at < now() - interval '7 days';
-- delete from public.student_sessions where expires_at < now() - interval '30 days';


-- ---------------------------------------------------------------------------
-- Cadastro rápido de aluno (link enviado pelo WhatsApp)
-- ---------------------------------------------------------------------------
alter table public.trainer_settings add column if not exists quick_signup_message text;

create table if not exists public.student_invites (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 token_hash text not null unique,
 phone text not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null,
 used_at timestamptz,
 student_id uuid references public.students(id) on delete set null
);
create index if not exists student_invites_admin_idx on public.student_invites(admin_id, created_at desc);
alter table public.student_invites enable row level security;
drop policy if exists "admin manages own invites" on public.student_invites;
create policy "admin manages own invites" on public.student_invites for all
 using (admin_id = auth.uid()) with check (admin_id = auth.uid());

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

-- Notificações push dos alunos
create table if not exists public.push_subscriptions (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references public.students(id) on delete cascade,
 admin_id uuid references auth.users(id) on delete cascade,
 endpoint text not null unique,
 p256dh text not null,
 auth text not null,
 user_agent text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists push_subscriptions_student_idx on public.push_subscriptions(student_id);
alter table public.push_subscriptions enable row level security;
drop policy if exists "admin reads push subscriptions" on public.push_subscriptions;
create policy "admin reads push subscriptions" on public.push_subscriptions for select using (public.owns_student(student_id));

-- Notificações v2
alter table public.appointments add column if not exists reminder_sent_at timestamptz;
alter table public.workout_plans add column if not exists published_at timestamptz;
alter table public.payments add column if not exists overdue_notified_at timestamptz;
alter table public.trainer_settings add column if not exists notify_class_reminder boolean not null default true;
alter table public.trainer_settings add column if not exists notify_fee boolean not null default true;
alter table public.trainer_settings add column if not exists fee_reminder_class int not null default 10 check (fee_reminder_class between 1 and 60);
alter table public.trainer_settings add column if not exists notify_overdue boolean not null default true;
-- O lembrete de aula roda via pg_cron + pg_net chamando /api/cron/lembretes a cada 5 minutos (configurado no projeto Supabase).

-- Pacotes de aulas e aulas experimentais
alter table public.payments add column if not exists classes int check (classes is null or classes between 0 and 200);
alter table public.student_checkins add column if not exists is_trial boolean not null default false;

-- Pop-ups (tela de notificações do aluno + automáticos)
create table if not exists public.student_notifications (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null, body text not null, kind text not null default 'manual',
  url text not null default '/aluno/notificacoes', ref text, seen_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists student_notifications_student_idx on public.student_notifications(student_id, created_at desc);
create index if not exists student_notifications_admin_idx on public.student_notifications(admin_id, created_at desc);
create unique index if not exists student_notifications_ref_uidx on public.student_notifications(student_id, ref) where ref is not null;
alter table public.student_notifications enable row level security;
drop policy if exists "admin reads own notifications" on public.student_notifications;
create policy "admin reads own notifications" on public.student_notifications for select using (admin_id = auth.uid());
alter table public.trainer_settings add column if not exists auto_checkin boolean not null default true;
alter table public.trainer_settings add column if not exists auto_payments boolean not null default true;
alter table public.trainer_settings add column if not exists auto_due boolean not null default true;
alter table public.trainer_settings add column if not exists auto_remind_12h boolean not null default true;
alter table public.appointments add column if not exists reminder12_sent_at timestamptz;
alter table public.students add column if not exists classes_adjust integer not null default 0 check (classes_adjust >= 0);
alter table public.students add column if not exists instagram text;
alter table public.students add column if not exists height_m numeric(3,2);
alter table public.students add column if not exists weight_kg numeric(5,1);

-- DRE: despesas, custos fixos recorrentes, pró-labore e meta de resultado
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete cascade,
  description text not null, amount numeric(12,2) not null check (amount >= 0),
  spent_on date not null default current_date, category text not null default 'Outros',
  is_investment boolean not null default false, notes text, created_at timestamptz not null default now()
);
create index if not exists expenses_admin_idx on public.expenses(admin_id, spent_on);
create table if not exists public.fixed_costs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id) on delete cascade,
  description text not null, amount numeric(12,2) not null check (amount >= 0),
  due_day int not null default 5 check (due_day between 1 and 31), category text not null default 'Outros',
  start_month date not null, end_month date, created_at timestamptz not null default now()
);
create index if not exists fixed_costs_admin_idx on public.fixed_costs(admin_id, start_month);
alter table public.expenses enable row level security;
alter table public.fixed_costs enable row level security;
drop policy if exists "admin manages own expenses" on public.expenses;
create policy "admin manages own expenses" on public.expenses for all using (admin_id = auth.uid()) with check (admin_id = auth.uid());
drop policy if exists "admin manages own fixed costs" on public.fixed_costs;
create policy "admin manages own fixed costs" on public.fixed_costs for all using (admin_id = auth.uid()) with check (admin_id = auth.uid());
alter table public.trainer_settings add column if not exists prolabore numeric(12,2) not null default 0;
alter table public.trainer_settings add column if not exists result_goal numeric(12,2) not null default 0;
alter table public.student_access_codes add column if not exists expires_at timestamptz;

-- Ficha por quantidade de treinos (Treino A, B, C...) em sequência, no lugar das semanas
alter table public.workout_plans add column if not exists workouts integer not null default 1 check (workouts between 1 and 10);
alter table public.workout_plans add column if not exists workout_names text[] not null default '{}';
alter table public.workout_plans add column if not exists workout_days text[] not null default '{}';
alter table public.workout_plan_items add column if not exists workout_no integer not null default 1 check (workout_no between 1 and 10);
alter table public.workout_sessions add column if not exists workout_no integer;
create index if not exists workout_sessions_plan_idx on public.workout_sessions(plan_id, completed_at);

-- ---------------------------------------------------------------------
-- Avaliação postural (fotos e movimentos lidos pela câmera; só o admin vê)
-- ---------------------------------------------------------------------
create table if not exists public.posture_assessments (
 id uuid primary key default gen_random_uuid(),
 admin_id uuid not null references auth.users(id) on delete cascade,
 student_id uuid not null references public.students(id) on delete cascade,
 assessed_at date not null default current_date,
 kind text not null check (kind in ('frente','lado','costas','agachamento_frente','agachamento_lado')),
 consent boolean not null default false,
 image_path text not null,
 landmarks jsonb not null default '[]',
 metrics jsonb not null default '[]',
 analysis text,
 created_at timestamptz default now()
);
create index if not exists posture_assessments_student_idx on public.posture_assessments(student_id, assessed_at desc);
alter table public.posture_assessments enable row level security;
drop policy if exists "admin manages posture" on public.posture_assessments;
create policy "admin manages posture" on public.posture_assessments for all
 using (admin_id = (select auth.uid())) with check (admin_id = (select auth.uid()) and public.owns_student(student_id));

-- Cor do adesivo de referência da avaliação postural (h em graus, s e v de 0 a 1, tol em graus)
alter table public.trainer_settings add column if not exists posture_marker jsonb;
