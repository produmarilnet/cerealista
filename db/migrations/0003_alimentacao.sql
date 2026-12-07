-- Cerealista — ALIMENTAÇÃO: quem comeu a quentinha em cada dia, em que setor.
-- A ideia veio do PRODUMAR (migrations 154, 155 e 157–160), com o setor no
-- lugar da obra.
--
-- A lista de quem come é À PARTE do cadastro de colaboradores: o motorista
-- que veio descarregar também come e não vira colaborador por isso. Quem é
-- colaborador fica LIGADO à ficha (colaborador_id): marcar a comida dele lança
-- a diária AZUL no mesmo dia e setor, a confirmar no fim do expediente.
-- Essa regra mora nas server actions (app/(app)/alimentacao/actions.ts).

create table alimentacao_pessoas (
  id              uuid primary key default gen_random_uuid(),
  nome            text not null check (length(trim(nome)) > 0),
  observacao      text,                  -- "motorista da carreta", "diária na limpeza"…
  colaborador_id  uuid references colaboradores(id) on delete set null,
  ativo           boolean not null default true,  -- arquivado sai da lista do dia
  criado_por      uuid references usuarios(id),
  criado_em       timestamptz not null default now()
);
create index alimentacao_pessoas_nome_idx on alimentacao_pessoas (nome);
-- um colaborador aparece uma vez só na lista da comida
create unique index alimentacao_pessoas_colab_uq on alimentacao_pessoas (colaborador_id)
  where colaborador_id is not null;

-- O valor fica gravado em cada refeição no dia em que foi marcada: mudar o
-- preço da quentinha não muda o custo dos meses que passaram.
create table alimentacao_refeicoes (
  id          uuid primary key default gen_random_uuid(),
  pessoa_id   uuid not null references alimentacao_pessoas(id) on delete cascade,
  data        date not null,
  setor_id    uuid references setores(id) on delete set null,
  valor       numeric(10, 2) not null check (valor >= 0),
  criado_por  uuid references usuarios(id),
  criado_em   timestamptz not null default now(),
  unique (pessoa_id, data)  -- o mesmo dia não conta duas vezes
);
create index alimentacao_refeicoes_data_idx on alimentacao_refeicoes (data);

-- O valor atual da quentinha: uma linha só.
create table alimentacao_config (
  id              int primary key default 1 check (id = 1),
  valor_refeicao  numeric(10, 2) not null default 15 check (valor_refeicao >= 0),
  atualizado_em   timestamptz not null default now()
);
insert into alimentacao_config (id, valor_refeicao) values (1, 15);
