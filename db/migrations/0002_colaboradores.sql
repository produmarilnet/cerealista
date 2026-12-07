-- Cerealista — COLABORADORES: a ficha, as diárias, os vales e o acerto.
-- A ideia veio do PRODUMAR (migrations 059, 064, 068, 069, 070 e 098), sem obra:
-- o dia de trabalho é ligado ao setor.

-- ── A ficha ────────────────────────────────────────────────────────────────
-- tipo:
--   diarista    → ganha por dia trabalhado (o calendário)
--   empreiteiro → ganha por serviço fechado (o lançamento de serviço)
--   clt         → salário do mês; o acerto paga o mês menos os vales
-- Os três podem ter diária avulsa: o valor_diaria fica no cadastro de todos.
create table colaboradores (
  id             uuid primary key default gen_random_uuid(),
  nome           text not null check (length(trim(nome)) > 0),
  apelido        text,
  tipo           text not null default 'diarista' check (tipo in ('diarista', 'empreiteiro', 'clt')),
  funcao         text,                       -- ajudante, operador, classificador…
  telefone       text,
  cpf            text,
  chave_pix      text,                       -- para pagar sem caçar o número no WhatsApp
  valor_diaria   numeric(12, 2) not null default 0 check (valor_diaria >= 0),
  salario_mensal numeric(12, 2) not null default 0 check (salario_mensal >= 0),
  setor_id       uuid references setores(id) on delete set null,  -- o setor de costume
  observacoes    text,
  ativo          boolean not null default true,  -- false = saiu, sem perder o histórico
  criado_por     uuid references usuarios(id),
  criado_em      timestamptz not null default now(),
  atualizado_em  timestamptz not null default now()
);
create unique index colaboradores_nome_uq on colaboradores (lower(trim(nome)));

-- ── O acerto (o pagamento) ────────────────────────────────────────────────
-- Fotografia da conta no dia em que o dinheiro saiu: corrigir uma diária
-- depois não reescreve o recibo. Apagar o acerto devolve os dias, os serviços
-- e os vales para "em aberto" (on delete set null nas tabelas de baixo).
create table colaborador_acertos (
  id               uuid primary key default gen_random_uuid(),
  colaborador_id   uuid not null references colaboradores(id) on delete cascade,
  data             date not null,                 -- o dia em que pagou
  ate              date not null,                 -- até que dia a conta foi fechada
  mes_referencia   date,                          -- CLT: o 1º dia do mês do salário
  total_diarias    numeric(12, 2) not null default 0,
  qtd_diarias      numeric(8, 1) not null default 0,  -- meia conta 0,5
  total_servicos   numeric(12, 2) not null default 0,
  total_salario    numeric(12, 2) not null default 0,
  total_vales      numeric(12, 2) not null default 0,
  valor_pago       numeric(12, 2) not null default 0, -- diárias + serviços + salário − vales
  observacao       text,
  criado_por       uuid references usuarios(id),
  criado_em        timestamptz not null default now()
);
create index colaborador_acertos_colab_idx on colaborador_acertos (colaborador_id, data desc);
-- o mesmo mês de salário não se paga duas vezes
create unique index colaborador_acertos_mes_uq on colaborador_acertos (colaborador_id, mes_referencia)
  where mes_referencia is not null;

-- ── O calendário: um registro por dia trabalhado ──────────────────────────
-- valor_diaria é COPIADO da ficha no lançamento: aumento de diária não muda o
-- que já foi trabalhado. Na meia diária o valor que conta é a metade.
-- a_confirmar = a diária AZUL que entrou junto com a comida e ainda espera o
-- "dia todo" ou "meia diária" do fim do expediente. Azul não entra no acerto.
create table colaborador_dias (
  id              uuid primary key default gen_random_uuid(),
  colaborador_id  uuid not null references colaboradores(id) on delete cascade,
  data            date not null,
  setor_id        uuid references setores(id) on delete set null,
  descricao       text,
  meia            boolean not null default false,
  valor_diaria    numeric(12, 2) not null default 0 check (valor_diaria >= 0),
  valor           numeric(12, 2) generated always as
                    (case when meia then round(valor_diaria / 2, 2) else valor_diaria end) stored,
  a_confirmar     boolean not null default false,
  origem          text check (origem in ('alimentacao')),  -- nulo = lançada à mão
  acerto_id       uuid references colaborador_acertos(id) on delete set null,
  registrado_por  text,                                    -- nome de quem marcou
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now(),
  unique (colaborador_id, data)  -- o mesmo dia não se paga duas vezes
);
create index colaborador_dias_data_idx on colaborador_dias (data);
create index colaborador_dias_acerto_idx on colaborador_dias (acerto_id);

-- ── O vale (adiantamento) ─────────────────────────────────────────────────
create table colaborador_vales (
  id              uuid primary key default gen_random_uuid(),
  colaborador_id  uuid not null references colaboradores(id) on delete cascade,
  data            date not null,
  valor           numeric(12, 2) not null check (valor > 0),
  observacao      text,
  acerto_id       uuid references colaborador_acertos(id) on delete set null,
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now()
);
create index colaborador_vales_colab_idx on colaborador_vales (colaborador_id, data);

-- ── O serviço fechado (empreita) ──────────────────────────────────────────
-- "Limpeza do silo 2 — R$ 800,00": soma no valor a receber e é quitado no
-- mesmo acerto das diárias.
create table colaborador_servicos (
  id              uuid primary key default gen_random_uuid(),
  colaborador_id  uuid not null references colaboradores(id) on delete cascade,
  data            date not null,
  setor_id        uuid references setores(id) on delete set null,
  descricao       text not null,
  valor           numeric(12, 2) not null check (valor > 0),
  acerto_id       uuid references colaborador_acertos(id) on delete set null,
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now()
);
create index colaborador_servicos_colab_idx on colaborador_servicos (colaborador_id, data);

-- ── O retrato de cada um: quanto ainda se deve ────────────────────────────
-- a_receber = diárias confirmadas + serviços ainda não acertados
-- saldo     = a_receber − vales em aberto (negativo: pegou mais do que trabalhou)
create view v_colaboradores as
select
  c.*,
  coalesce(d.dias_pendentes, 0)  as dias_pendentes,
  coalesce(d.valor_pendente, 0)  as diarias_pendentes,
  coalesce(d.azuis, 0)           as azuis,
  coalesce(s.valor_pendente, 0)  as servicos_pendentes,
  coalesce(v.valor_pendente, 0)  as vales_pendentes,
  coalesce(d.valor_pendente, 0) + coalesce(s.valor_pendente, 0) as a_receber,
  coalesce(d.valor_pendente, 0) + coalesce(s.valor_pendente, 0) - coalesce(v.valor_pendente, 0) as saldo,
  u.ultimo_dia,
  a.ultimo_acerto
from colaboradores c
left join lateral (
  select
    sum(case when x.meia then 0.5 else 1 end) filter (where not x.a_confirmar) as dias_pendentes,
    sum(x.valor) filter (where not x.a_confirmar) as valor_pendente,
    count(*) filter (where x.a_confirmar)         as azuis
  from colaborador_dias x
  where x.colaborador_id = c.id and x.acerto_id is null
) d on true
left join lateral (
  select sum(x.valor) as valor_pendente
  from colaborador_servicos x where x.colaborador_id = c.id and x.acerto_id is null
) s on true
left join lateral (
  select sum(x.valor) as valor_pendente
  from colaborador_vales x where x.colaborador_id = c.id and x.acerto_id is null
) v on true
left join lateral (
  select max(x.data) as ultimo_dia from colaborador_dias x where x.colaborador_id = c.id
) u on true
left join lateral (
  select max(x.data) as ultimo_acerto from colaborador_acertos x where x.colaborador_id = c.id
) a on true;
