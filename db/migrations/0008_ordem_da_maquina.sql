-- Cerealista — ORDEM DA MÁQUINA (pedido do dono, 18/12/2026), como a OS do
-- PRODUMAR: o encarregado direciona uma máquina e um colaborador para uma
-- plantação; a ordem aparece na tela do operador, que INICIA o serviço anotando
-- só o horímetro. Daí em diante é o serviço de sempre (migration 0006).

-- ── De quem é o login ───────────────────────────────────────────────────────
-- A ordem é dada ao COLABORADOR (a ficha); o login do operador aponta para a
-- ficha dele, e é assim que a ordem chega no celular certo.
alter table usuarios add column colaborador_id uuid references colaboradores(id) on delete set null;
create unique index usuarios_colaborador_uq on usuarios (colaborador_id);

-- ── A ordem ─────────────────────────────────────────────────────────────────
-- servico_id vazio = esperando o operador iniciar. Se o serviço aberto por
-- engano for apagado, a ordem volta a esperar.
create table maquina_ordens (
  id              uuid primary key default gen_random_uuid(),
  maquina_id      uuid not null references maquinas(id) on delete cascade,
  colaborador_id  uuid not null references colaboradores(id) on delete cascade,
  setor_id        uuid not null references setores(id),
  data            date not null,                                  -- o dia do serviço
  descricao       text,                                           -- o que é para fazer
  servico_id      uuid unique references maquina_servicos(id) on delete set null,
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now()
);
create index maquina_ordens_esperando_idx on maquina_ordens (colaborador_id, data) where servico_id is null;
