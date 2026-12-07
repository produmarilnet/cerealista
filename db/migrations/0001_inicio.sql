-- Cerealista — estrutura inicial: usuários, login e setores.

-- ── Usuários e login ───────────────────────────────────────────────────────
-- Papéis:
--   admin        → tudo, inclusive cadastrar usuários
--   financeiro   → cadastros (colaboradores, setores, máquinas), vales e acertos
--   encarregado  → marca diária, comida e uso de máquina; não mexe em dinheiro
--   visualizador → só olha
create table usuarios (
  id          uuid primary key default gen_random_uuid(),
  nome        text not null,
  email       text not null unique,
  senha_hash  text not null,
  papel       text not null check (papel in ('admin', 'financeiro', 'encarregado', 'visualizador')),
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

-- O cookie guarda o token; aqui fica só o hash dele.
create table sessoes (
  token_hash  text primary key,
  usuario_id  uuid not null references usuarios(id) on delete cascade,
  expira_em   timestamptz not null,
  criado_em   timestamptz not null default now()
);
create index sessoes_usuario_idx on sessoes(usuario_id);

-- ── Setores ────────────────────────────────────────────────────────────────
-- Na Cerealista não há obra: tudo o que custa (a diária, a comida, a hora da
-- máquina) é ligado ao SETOR onde a pessoa ou a máquina trabalhou no dia
-- (recebimento, secador, armazém, expedição…). Setor sai de uso desativado,
-- nunca apagado: o que já foi lançado nele continua contando.
create table setores (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null check (length(trim(nome)) > 0),
  ativo      boolean not null default true,
  criado_por uuid references usuarios(id),
  criado_em  timestamptz not null default now()
);
create unique index setores_nome_uq on setores (lower(nome));

insert into setores (nome) values
  ('RECEBIMENTO'), ('SECADOR'), ('ARMAZÉM'), ('EXPEDIÇÃO'), ('MANUTENÇÃO'), ('ESCRITÓRIO');
