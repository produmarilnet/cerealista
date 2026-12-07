-- Cerealista — MÁQUINAS: o cadastro, o uso de cada dia e o que cada uma custa.
-- A ideia veio da Frota do PRODUMAR (migrations 001, 003, 073 e 132): ficha
-- própria, controle por horímetro ou hodômetro e o valor da hora, que leva o
-- custo da máquina para o setor onde ela trabalhou.

create table maquinas (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (length(trim(nome)) > 0),  -- "Trator MF 275", "Pá carregadeira"
  tipo            text,               -- trator, pá carregadeira, caminhão, secador…
  marca           text,
  modelo          text,
  ano             int check (ano is null or ano between 1950 and 2100),
  placa           text,               -- só o que roda na rua
  identificacao   text,               -- nº de série, chassi ou patrimônio
  -- como se mede o trabalho: horímetro (horas), hodômetro (km) ou nada
  controle        text not null default 'horimetro' check (controle in ('horimetro', 'km', 'nenhum')),
  leitura_inicial numeric(12, 1) not null default 0 check (leitura_inicial >= 0),
  -- quanto vale uma hora (ou um km) da máquina: é o custo que vai para o setor
  valor_hora      numeric(12, 2) not null default 0 check (valor_hora >= 0),
  setor_id        uuid references setores(id) on delete set null,  -- onde costuma ficar
  observacoes     text,
  ativo           boolean not null default true,  -- vendida/parada de vez, sem perder o histórico
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now(),
  atualizado_em   timestamptz not null default now()
);
create unique index maquinas_nome_uq on maquinas (lower(trim(nome)));

-- O uso do dia: quanto trabalhou (horas ou km), em que setor, com quem.
-- leitura_final é a marcação do horímetro/hodômetro no fim; quantidade é o
-- que trabalhou (final − inicial, ou digitado quando a máquina não tem relógio).
create table maquina_usos (
  id               uuid primary key default gen_random_uuid(),
  maquina_id       uuid not null references maquinas(id) on delete cascade,
  data             date not null,
  setor_id         uuid references setores(id) on delete set null,
  operador_id      uuid references colaboradores(id) on delete set null,
  operador_nome    text,                -- copiado (ou digitado: nem todo operador é colaborador)
  leitura_inicial  numeric(12, 1),
  leitura_final    numeric(12, 1),
  quantidade       numeric(12, 1) not null check (quantidade >= 0),
  valor_hora       numeric(12, 2) not null default 0,  -- copiado da ficha no lançamento
  custo            numeric(12, 2) generated always as (round(quantidade * valor_hora, 2)) stored,
  descricao        text,
  criado_por       uuid references usuarios(id),
  criado_em        timestamptz not null default now(),
  check (leitura_final is null or leitura_inicial is null or leitura_final >= leitura_inicial)
);
create index maquina_usos_maquina_idx on maquina_usos (maquina_id, data desc);
create index maquina_usos_data_idx on maquina_usos (data);

-- O que a máquina custou: combustível, manutenção, peça, pneu…
-- No abastecimento, litros + leitura dão a média de consumo.
create table maquina_despesas (
  id          uuid primary key default gen_random_uuid(),
  maquina_id  uuid not null references maquinas(id) on delete cascade,
  data        date not null,
  categoria   text not null,
  descricao   text,
  valor       numeric(12, 2) not null check (valor >= 0),
  fornecedor  text,
  litros      numeric(12, 2) check (litros is null or litros >= 0),
  leitura     numeric(12, 1) check (leitura is null or leitura >= 0),
  criado_por  uuid references usuarios(id),
  criado_em   timestamptz not null default now()
);
create index maquina_despesas_maquina_idx on maquina_despesas (maquina_id, data desc);

-- Leitura atual = a maior marcação lançada (cadastro, uso ou abastecimento).
create view v_maquinas as
select
  m.*,
  greatest(
    m.leitura_inicial,
    coalesce((select max(u.leitura_final) from maquina_usos u where u.maquina_id = m.id), 0),
    coalesce((select max(d.leitura) from maquina_despesas d where d.maquina_id = m.id), 0)
  ) as leitura_atual,
  (select max(u.data) from maquina_usos u where u.maquina_id = m.id) as ultimo_uso
from maquinas m;
