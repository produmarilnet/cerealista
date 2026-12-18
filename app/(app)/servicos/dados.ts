import "server-only";
import { sql } from "@/lib/db";
import type { PausaServico, ServicoMaquina, Usuario } from "@/lib/types";

export type ServicoNaTela = ServicoMaquina & {
  maquina: string;
  controle: string;
  setor: string;
  pausas: PausaServico[];
};

/** Uma ordem do encarregado esperando o operador iniciar (migration 0008). */
export type OrdemNaTela = {
  id: string;
  maquina_id: string;
  maquina: string;
  controle: string;
  leitura_atual: number;
  colaborador: string;
  setor: string;
  data: string;
  descricao: string | null;
  mandou: string | null;
  /** O colaborador entra pelo celular como operador? Sem isso a ordem não chega nele. */
  tem_acesso: boolean;
  /** A máquina está em outro serviço agora: só inicia depois que ele for finalizado. */
  ocupada: boolean;
};

/** As ordens esperando para iniciar (o operador vê só as da ficha dele), ou uma só. */
export async function ordensEsperando(eu: Usuario, id?: string): Promise<OrdemNaTela[]> {
  const soDoOperador = eu.papel === "operador";
  return sql<OrdemNaTela[]>`
    select o.id, o.maquina_id, m.nome as maquina, m.controle, m.leitura_atual, c.nome as colaborador,
      t.nome as setor, o.data, o.descricao, u.nome as mandou,
      exists (select 1 from usuarios x where x.colaborador_id = c.id and x.papel = 'operador' and x.ativo) as tem_acesso,
      exists (select 1 from maquina_servicos s where s.maquina_id = m.id and s.finalizado_em is null) as ocupada
    from maquina_ordens o
    join v_maquinas m on m.id = o.maquina_id
    join colaboradores c on c.id = o.colaborador_id
    join setores t on t.id = o.setor_id
    left join usuarios u on u.id = o.criado_por
    where o.servico_id is null
      and (${!soDoOperador} or o.colaborador_id = ${eu.colaborador_id})
      ${id ? sql`and o.id::text = ${id}` : sql``}
    order by o.data, o.criado_em`;
}

/**
 * Os serviços para a tela: os abertos (o operador vê só os dele: o que abriu ou o da ficha dele) ou um só.
 * Junta a máquina, a plantação e as pausas de cada um.
 */
export async function servicosDaTela(
  eu: Usuario,
  filtro: { abertos: true } | { id: string } | { terminadosEm: string },
): Promise<ServicoNaTela[]> {
  const soDoOperador = eu.papel === "operador";
  const linhas = await sql<Omit<ServicoNaTela, "pausas">[]>`
    select s.*, m.nome as maquina, m.controle, t.nome as setor
    from maquina_servicos s
    join maquinas m on m.id = s.maquina_id
    join setores t on t.id = s.setor_id
    where ${"id" in filtro ? sql`s.id = ${filtro.id}` : "abertos" in filtro ? sql`s.finalizado_em is null` : sql`s.finalizado_em is not null and s.data = ${filtro.terminadosEm}`}
      and (${!soDoOperador} or s.usuario_id = ${eu.id} or s.operador_id = ${eu.colaborador_id})
    order by s.iniciado_em desc`.catch(() => []);
  if (linhas.length === 0) return [];
  const pausas = await sql<PausaServico[]>`
    select * from maquina_servico_pausas where servico_id in ${sql(linhas.map((l) => l.id))} order by numero`;
  return linhas.map((l) => ({ ...l, pausas: pausas.filter((p) => p.servico_id === l.id) }));
}
