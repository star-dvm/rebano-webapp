-- Extensión útil
create extension if not exists pgcrypto;

-- Tabla de perfiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  full_name text not null,
  role text not null check (role in ('operador','jefe')),
  rebano_asignado text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Usuarios ven su propio perfil"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

create policy "Usuarios actualizan su propio perfil"
on public.profiles
for update
to authenticated
using (auth.uid() = id);

-- Reportes diarios
create table if not exists public.reportes_diarios (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  operador_id uuid not null references public.profiles(id),
  rebano text not null,
  temperatura_ambiental numeric(5,2),
  cumplimiento_plan boolean not null,
  descripcion_incumplimiento text,
  created_at timestamptz not null default now()
);

alter table public.reportes_diarios enable row level security;

create policy "Operador crea su reporte"
on public.reportes_diarios
for insert
to authenticated
with check (auth.uid() = operador_id);

create policy "Operador ve sus reportes o jefe ve todos"
on public.reportes_diarios
for select
to authenticated
using (
  auth.uid() = operador_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'jefe'
  )
);

create policy "Operador actualiza sus reportes o jefe"
on public.reportes_diarios
for update
to authenticated
using (
  auth.uid() = operador_id
  or exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'jefe'
  )
);

-- Casos clínicos
create table if not exists public.casos_clinicos (
  id uuid primary key default gen_random_uuid(),
  reporte_id uuid not null references public.reportes_diarios(id) on delete cascade,
  fecha_caso date not null,
  id_animal text not null,
  signos text[] not null default '{}',
  tratamiento text,
  atendido_por text
);

alter table public.casos_clinicos enable row level security;

create policy "Casos por dueño del reporte o jefe"
on public.casos_clinicos
for all
to authenticated
using (
  exists (
    select 1
    from public.reportes_diarios r
    left join public.profiles p on p.id = auth.uid()
    where r.id = reporte_id
      and (r.operador_id = auth.uid() or p.role = 'jefe')
  )
)
with check (
  exists (
    select 1
    from public.reportes_diarios r
    left join public.profiles p on p.id = auth.uid()
    where r.id = reporte_id
      and (r.operador_id = auth.uid() or p.role = 'jefe')
  )
);

-- Muertes
create table if not exists public.muertes (
  id uuid primary key default gen_random_uuid(),
  reporte_id uuid not null references public.reportes_diarios(id) on delete cascade,
  id_animal text not null,
  fecha_muerte date not null,
  descripcion text
);

alter table public.muertes enable row level security;

create policy "Muertes por dueño del reporte o jefe"
on public.muertes
for all
to authenticated
using (
  exists (
    select 1
    from public.reportes_diarios r
    left join public.profiles p on p.id = auth.uid()
    where r.id = reporte_id
      and (r.operador_id = auth.uid() or p.role = 'jefe')
  )
)
with check (
  exists (
    select 1
    from public.reportes_diarios r
    left join public.profiles p on p.id = auth.uid()
    where r.id = reporte_id
      and (r.operador_id = auth.uid() or p.role = 'jefe')
  )
);

-- Cierres
create table if not exists public.cierres_casos (
  id uuid primary key default gen_random_uuid(),
  reporte_id uuid not null references public.reportes_diarios(id) on delete cascade,
  fecha_cierre date not null,
  id_animal text not null
);

alter table public.cierres_casos enable row level security;

create policy "Cierres por dueño del reporte o jefe"
on public.cierres_casos
for all
to authenticated
using (
  exists (
    select 1
    from public.reportes_diarios r
    left join public.profiles p on p.id = auth.uid()
    where r.id = reporte_id
      and (r.operador_id = auth.uid() or p.role = 'jefe')
  )
)
with check (
  exists (
    select 1
    from public.reportes_diarios r
    left join public.profiles p on p.id = auth.uid()
    where r.id = reporte_id
      and (r.operador_id = auth.uid() or p.role = 'jefe')
  )
);
