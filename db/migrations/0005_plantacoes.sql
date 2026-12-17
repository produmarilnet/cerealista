-- Cerealista — os SETORES viram PLANTAÇÕES (pedido do dono em 17/12/2026).
--
-- "Arroz no Marquinho" é um setor: tudo o que for gasto lá vai para ele —
-- diária e comida de quem trabalhou, hora de trator, hectare do drone, a parte
-- da colheitadeira, o frete do caminhão, a semente, o adubo, a ureia, o
-- defensivo e o combustível.

-- ── Apaga os setores que vieram prontos ────────────────────────────────────
-- Recebimento, secador, armazém… eram de exemplo e não tinham lançamento.
-- O que apontava para eles fica sem setor (on delete set null).
delete from setores;

-- ── O cadastro da plantação ────────────────────────────────────────────────
alter table setores
  add column cultura      text,                     -- ARROZ, SOJA, MILHO…
  add column area_ha      numeric(10, 2) check (area_ha is null or area_ha > 0),
  add column safra        text,                     -- 2026/2027
  add column data_plantio date,
  add column observacoes  text;

-- ── Como cada máquina é cobrada ────────────────────────────────────────────
-- hora       → trator: horas × valor da hora
-- km         → horas/km do hodômetro × valor do km
-- hectare    → drone, pulverizador: hectares × valor do hectare
-- tonelada   → caminhão: toneladas × valor da tonelada (muda com o destino)
-- percentual → colheitadeira: fica com uma parte do que colhe (18% dos
--              sacos). O custo em dinheiro é sacos × % × preço da saca no dia.
-- O valor por unidade continua na coluna valor_hora.
alter table maquinas
  add column cobranca text not null default 'hora'
    check (cobranca in ('hora', 'km', 'hectare', 'tonelada', 'percentual')),
  add column percentual numeric(5, 2) check (percentual is null or (percentual > 0 and percentual <= 100)),
  add column sacos_por_graneleiro numeric(8, 1) check (sacos_por_graneleiro is null or sacos_por_graneleiro > 0);

update maquinas set cobranca = 'km' where controle = 'km';
update maquinas set cobranca = 'tonelada' where observacoes ilike '%tonelada%';
update maquinas set cobranca = 'hectare' where observacoes ilike '%hectare%';
-- a TC 5090 diz só "mesma observação da outra colheitadeira": vale o tipo
update maquinas set cobranca = 'percentual', percentual = 18
  where observacoes ilike '%porcentagem%' or observacoes ilike '%graneleiro%' or upper(tipo) = 'COLHEITADEIRA';
update maquinas set sacos_por_graneleiro = 85 where cobranca = 'percentual' and nome ilike '%CS6090%';
update maquinas set sacos_por_graneleiro = 50 where cobranca = 'percentual' and nome ilike '%TC 5090%';

-- A view guarda as colunas de quando foi criada: refaz para trazer as novas.
drop view v_maquinas;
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

-- O uso guarda a cobrança do dia (copiada da ficha). quantidade é o que se
-- cobra: horas, km, hectares, toneladas ou SACOS COLHIDOS. valor_hora é o
-- valor de cada unidade; na colheitadeira é o preço da saca × percentual, e o
-- custo (coluna gerada, quantidade × valor_hora) continua certo.
alter table maquina_usos
  add column cobranca text not null default 'hora'
    check (cobranca in ('hora', 'km', 'hectare', 'tonelada', 'percentual')),
  add column graneleiros numeric(8, 1) check (graneleiros is null or graneleiros > 0),
  add column sacos_por_graneleiro numeric(8, 1),
  add column percentual numeric(5, 2),
  add column preco_saca numeric(12, 2) check (preco_saca is null or preco_saca >= 0);

update maquina_usos u set cobranca = m.cobranca from maquinas m where m.id = u.maquina_id;

-- Na colheitadeira o valor de cada saco colhido é preço × 18%: precisa de
-- mais casas para o custo não arredondar errado. A coluna gerada sai e volta.
alter table maquina_usos drop column custo;
alter table maquina_usos alter column valor_hora type numeric(14, 4);
alter table maquina_usos add column custo numeric(12, 2) generated always as (round(quantidade * valor_hora, 2)) stored;

-- ── Insumos: semente, adubo, ureia, defensivo, combustível ─────────────────
create table insumos (
  id           uuid primary key default gen_random_uuid(),
  nome         text not null check (length(trim(nome)) > 0),   -- "UREIA", "SEMENTE ARROZ IRGA 424"
  categoria    text not null check (categoria in ('semente', 'adubo', 'ureia', 'defensivo', 'combustivel', 'outro')),
  unidade      text not null default 'KG',                     -- KG, SACO, L, T, UN
  observacoes  text,
  ativo        boolean not null default true,
  criado_por   uuid references usuarios(id),
  criado_em    timestamptz not null default now()
);
create unique index insumos_nome_uq on insumos (lower(trim(nome)));

-- Entrada = compra (o que entrou no depósito/tanque, com o preço pago).
-- Saída  = o que foi para a plantação. valor_unitario da saída é o preço
-- médio das compras no dia do lançamento (ou o digitado, se nunca houve
-- compra): o custo da plantação não muda quando chega compra nova.
create table insumo_movimentos (
  id              uuid primary key default gen_random_uuid(),
  insumo_id       uuid not null references insumos(id) on delete cascade,
  tipo            text not null check (tipo in ('entrada', 'saida')),
  data            date not null,
  quantidade      numeric(14, 3) not null check (quantidade > 0),
  valor_unitario  numeric(14, 4) not null default 0 check (valor_unitario >= 0),
  valor_total     numeric(14, 2) generated always as (round(quantidade * valor_unitario, 2)) stored,
  setor_id        uuid references setores(id) on delete set null,   -- saída: a plantação
  maquina_id      uuid references maquinas(id) on delete set null,  -- combustível: em que máquina
  fornecedor      text,                                             -- entrada: de quem comprou
  descricao       text,
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now()
);
create index insumo_movimentos_insumo_idx on insumo_movimentos (insumo_id, data desc);
create index insumo_movimentos_setor_idx on insumo_movimentos (setor_id, data desc);

-- O saldo de cada insumo e o preço médio das compras.
create view v_insumos as
select
  i.*,
  coalesce(e.qtd, 0) - coalesce(s.qtd, 0) as saldo,
  coalesce(e.qtd, 0) as entrou,
  coalesce(s.qtd, 0) as saiu,
  case when coalesce(e.qtd, 0) > 0 then round(e.valor / e.qtd, 4) else 0 end as preco_medio
from insumos i
left join lateral (
  select sum(quantidade) as qtd, sum(valor_total) as valor
  from insumo_movimentos m where m.insumo_id = i.id and m.tipo = 'entrada'
) e on true
left join lateral (
  select sum(quantidade) as qtd
  from insumo_movimentos m where m.insumo_id = i.id and m.tipo = 'saida'
) s on true;

-- ── Outros gastos da plantação ─────────────────────────────────────────────
-- O que não é insumo, máquina nem gente: arrendamento, análise de solo,
-- serviço de terceiro, frete avulso…
create table setor_gastos (
  id          uuid primary key default gen_random_uuid(),
  setor_id    uuid not null references setores(id) on delete cascade,
  data        date not null,
  categoria   text not null,
  descricao   text,
  valor       numeric(12, 2) not null check (valor > 0),
  fornecedor  text,
  criado_por  uuid references usuarios(id),
  criado_em   timestamptz not null default now()
);
create index setor_gastos_setor_idx on setor_gastos (setor_id, data desc);
