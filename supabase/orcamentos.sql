-- ============================================================================
-- MSI IT Solutions — Tabela de Orçamentos (Supabase / PostgreSQL)
-- Execute este script no SQL Editor do seu projeto Supabase.
-- Obs.: Caso a tabela imutável `backup_orcamentos` e a trigger de backup
-- já existam, este script usa `IF NOT EXISTS` para não sobrescrevê-las.
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.orcamentos (
  id uuid primary key default gen_random_uuid(),
  numero serial not null unique,
  cliente_nome text not null default '',
  cliente_empresa text not null default '',
  itens jsonb not null default '[]'::jsonb,
  observacoes_garantia text not null default '',
  validade_dias integer not null default 15,
  cidade text not null default 'Pelotas',
  data_orcamento date not null default current_date,
  total_geral numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices úteis para ordenação por atualização/número e busca por cliente
create index if not exists idx_orcamentos_updated_at on public.orcamentos (updated_at desc);
create index if not exists idx_orcamentos_numero on public.orcamentos (numero desc);

-- Atualiza automaticamente `updated_at` em cada UPDATE
create or replace function public.set_orcamentos_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orcamentos_updated_at on public.orcamentos;
create trigger trg_orcamentos_updated_at
before update on public.orcamentos
for each row
execute function public.set_orcamentos_updated_at();

-- ============================================================================
-- Row Level Security (RLS)
-- Como o app utiliza acesso simples por PIN no front-end com a chave anon,
-- liberamos as operações CRUD apenas na tabela `orcamentos`.
-- ============================================================================
alter table public.orcamentos enable row level security;

drop policy if exists "orcamentos_select_all" on public.orcamentos;
create policy "orcamentos_select_all"
  on public.orcamentos
  for select
  to anon, authenticated
  using (true);

drop policy if exists "orcamentos_insert_all" on public.orcamentos;
create policy "orcamentos_insert_all"
  on public.orcamentos
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "orcamentos_update_all" on public.orcamentos;
create policy "orcamentos_update_all"
  on public.orcamentos
  for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "orcamentos_delete_all" on public.orcamentos;
create policy "orcamentos_delete_all"
  on public.orcamentos
  for delete
  to anon, authenticated
  using (true);
