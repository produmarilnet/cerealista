import "server-only";
import { sql } from "@/lib/db";
import type { PausaServico, ServicoMaquina, Usuario } from "@/lib/types";

export type ServicoNaTela = ServicoMaquina & {
  maquina: string;
  controle: string;
  setor: string;
  pausas: PausaServico[];
};

/**
 * Os serviços para a tela: os abertos (o operador vê só os dele) ou um só.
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
      and (${!soDoOperador} or s.usuario_id = ${eu.id})
    order by s.iniciado_em desc`.catch(() => []);
  if (linhas.length === 0) return [];
  const pausas = await sql<PausaServico[]>`
    select * from maquina_servico_pausas where servico_id in ${sql(linhas.map((l) => l.id))} order by numero`;
  return linhas.map((l) => ({ ...l, pausas: pausas.filter((p) => p.servico_id === l.id) }));
}
