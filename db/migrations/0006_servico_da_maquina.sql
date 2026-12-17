-- Cerealista — SERVIÇO DA MÁQUINA com horímetro, como no PRODUMAR (Frota,
-- migrations 025, 075, 094 e 161): o operador INICIA anotando o horímetro,
-- PAUSA e CONTINUA quantas vezes precisar (almoço, chuva, abastecer) e
-- FINALIZA no fim do dia com o horímetro final. Ao finalizar, as horas viram
-- um uso da máquina (maquina_usos) na plantação, com o custo de sempre.
--
-- Horas trabalhadas = (final − inicial) − o que o horímetro andou durante as
-- pausas (volta − pausa). Parada de verdade não anda o horímetro, então
-- normalmente é só final − inicial.

-- ── O papel de operador: entra pelo celular e só vê o serviço dele ────────
alter table usuarios drop constraint usuarios_papel_check;
alter table usuarios add constraint usuarios_papel_check
  check (papel in ('admin', 'financeiro', 'encarregado', 'operador', 'visualizador'));

-- ── O serviço ───────────────────────────────────────────────────────────────
create table maquina_servicos (
  id               uuid primary key default gen_random_uuid(),
  maquina_id       uuid not null references maquinas(id) on delete cascade,
  setor_id         uuid not null references setores(id),       -- a plantação que paga as horas
  operador_id      uuid references colaboradores(id) on delete set null,
  operador_nome    text,
  usuario_id       uuid references usuarios(id),                -- quem abriu (o operador no celular)
  data             date not null,                               -- o dia em que começou (hora de Brasília)
  descricao        text,                                        -- o que vai fazer: gradear, plantar…
  leitura_inicial  numeric(12, 1) not null check (leitura_inicial >= 0),
  iniciado_em      timestamptz not null default now(),
  leitura_final    numeric(12, 1),
  finalizado_em    timestamptz,
  observacao_final text,
  horas            numeric(12, 1),                              -- o que trabalhou, gravado ao finalizar
  uso_id           uuid references maquina_usos(id) on delete set null,
  criado_em        timestamptz not null default now(),
  check (leitura_final is null or leitura_final >= leitura_inicial)
);
-- uma máquina só tem um serviço aberto por vez
create unique index maquina_servicos_aberto_uq on maquina_servicos (maquina_id) where finalizado_em is null;
create index maquina_servicos_data_idx on maquina_servicos (data desc);

-- ── As pausas: cada pausa → volta é uma linha; sem volta = está pausado ─────
create table maquina_servico_pausas (
  id             uuid primary key default gen_random_uuid(),
  servico_id     uuid not null references maquina_servicos(id) on delete cascade,
  numero         int not null,
  pausou_em      timestamptz not null default now(),
  leitura_pausa  numeric(12, 1) not null check (leitura_pausa >= 0),
  motivo         text,
  voltou_em      timestamptz,
  leitura_volta  numeric(12, 1),
  unique (servico_id, numero),
  check (leitura_volta is null or leitura_volta >= leitura_pausa)
);
create unique index maquina_servico_pausas_aberta_uq on maquina_servico_pausas (servico_id) where voltou_em is null;

-- ── Leitura atual da máquina conta também o serviço em andamento ───────────
drop view v_maquinas;
create view v_maquinas as
select
  m.*,
  greatest(
    m.leitura_inicial,
    coalesce((select max(u.leitura_final) from maquina_usos u where u.maquina_id = m.id), 0),
    coalesce((select max(d.leitura) from maquina_despesas d where d.maquina_id = m.id), 0),
    coalesce((select max(greatest(s.leitura_inicial, coalesce(s.leitura_final, 0)))
                from maquina_servicos s where s.maquina_id = m.id), 0),
    coalesce((select max(greatest(p.leitura_pausa, coalesce(p.leitura_volta, 0)))
                from maquina_servico_pausas p join maquina_servicos s on s.id = p.servico_id
               where s.maquina_id = m.id), 0)
  ) as leitura_atual,
  (select max(u.data) from maquina_usos u where u.maquina_id = m.id) as ultimo_uso
from maquinas m;
