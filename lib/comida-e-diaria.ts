import "server-only";
import type postgres from "postgres";

// ── A comida que marca a diária ────────────────────────────────────────────
//
// A mesma regra do PRODUMAR (migrations 157–160), com o setor no lugar da obra:
//
// - Marcou a comida de quem está ligado a uma ficha de colaborador → entra a
//   diária AZUL (a_confirmar) naquele dia e setor, com a diária da ficha.
//   No fim do expediente alguém diz "dia todo" (verde) ou "meia" (amarelo).
// - Desmarcou a comida antes de confirmar → a diária azul sai junto.
// - Trocou o setor da comida → a diária azul vai junto para o setor novo.
// - Dia que já tinha diária lançada à mão, ou já confirmada, não é mexido.
// - Dia já ACERTADO não é mexido nunca: nem a diária que já existe, nem dia
//   novo dentro do período que já foi pago (até a data `ate` do acerto).
// - Carteira assinada (clt) não ganha diária: o salário é do mês.
//
// Todas recebem a transação de quem chamou, para a comida e a diária
// mudarem juntas ou não mudarem.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Banco = postgres.TransactionSql<any>;

/** Comida marcada (ou com setor novo): lança ou move a diária azul. */
export async function diariaDaComida(
  tx: Banco,
  pessoaId: string,
  data: string,
  setorId: string | null,
  quem: { id: string; nome: string },
): Promise<void> {
  await tx`
    insert into colaborador_dias
      (colaborador_id, data, setor_id, valor_diaria, a_confirmar, origem, registrado_por, criado_por)
    select c.id, ${data}, ${setorId}, c.valor_diaria, true, 'alimentacao', ${quem.nome}, ${quem.id}
    from alimentacao_pessoas p
    join colaboradores c on c.id = p.colaborador_id
    where p.id = ${pessoaId}
      and c.tipo <> 'clt'
      and not exists (
        select 1 from colaborador_acertos a where a.colaborador_id = c.id and a.ate >= ${data}::date
      )
    on conflict (colaborador_id, data) do update
      set setor_id = excluded.setor_id
      where colaborador_dias.origem = 'alimentacao'
        and colaborador_dias.a_confirmar
        and colaborador_dias.acerto_id is null`;
}

/** Comida desmarcada: a diária azul daquele dia sai junto (a confirmada fica). */
export async function tirarDiariaDaComida(tx: Banco, pessoaId: string, data: string): Promise<void> {
  await tx`
    delete from colaborador_dias d
    using alimentacao_pessoas p
    where p.id = ${pessoaId}
      and d.colaborador_id = p.colaborador_id
      and d.data = ${data}
      and d.origem = 'alimentacao'
      and d.a_confirmar
      and d.acerto_id is null`;
}

/**
 * Acabou de ligar a pessoa da comida à ficha: as refeições dos últimos 7 dias
 * viram diárias azuis (só nos dias que ainda não têm diária nem foram pagos).
 * Devolve quantas entraram.
 */
export async function diariasDosUltimosDias(
  tx: Banco,
  pessoaId: string,
  hoje: string,
  quem: { id: string; nome: string },
): Promise<number> {
  const linhas = await tx`
    insert into colaborador_dias
      (colaborador_id, data, setor_id, valor_diaria, a_confirmar, origem, registrado_por, criado_por)
    select c.id, r.data, r.setor_id, c.valor_diaria, true, 'alimentacao', ${quem.nome}, ${quem.id}
    from alimentacao_refeicoes r
    join alimentacao_pessoas p on p.id = r.pessoa_id
    join colaboradores c on c.id = p.colaborador_id
    where r.pessoa_id = ${pessoaId}
      and r.data between (${hoje}::date - 6) and ${hoje}::date
      and c.tipo <> 'clt'
      and not exists (
        select 1 from colaborador_acertos a where a.colaborador_id = c.id and a.ate >= r.data
      )
    on conflict (colaborador_id, data) do nothing
    returning id`;
  return linhas.count;
}
