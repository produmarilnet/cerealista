import "server-only";
import { sql } from "./db";
import type { CategoriaInsumo, Setor } from "./types";

/** Os setores (plantações), os ativos primeiro (por nome). */
export async function listarSetores(): Promise<Setor[]> {
  return sql<Setor[]>`select id, nome, ativo from setores order by ativo desc, nome`;
}

/** id → nome, para mostrar o setor de cada lançamento. */
export function nomesDosSetores(setores: Setor[]): Map<string, string> {
  return new Map(setores.map((s) => [s.id, s.nome]));
}

/** Tudo o que uma plantação custou, por tipo de gasto. */
export type CustosPlantacao = {
  diarias: number;
  dias: number; // meia conta 0,5
  comida: number;
  quentinhas: number;
  maquinas: number;
  insumos: Record<CategoriaInsumo, number>;
  outros: number;
  sacos_colhidos: number; // o bruto das colheitadeiras
  total: number;
};

function vazio(): CustosPlantacao {
  return {
    diarias: 0,
    dias: 0,
    comida: 0,
    quentinhas: 0,
    maquinas: 0,
    insumos: { semente: 0, adubo: 0, ureia: 0, defensivo: 0, combustivel: 0, outro: 0 },
    outros: 0,
    sacos_colhidos: 0,
    total: 0,
  };
}

/**
 * O custo de cada plantação (chave = id do setor; "" = sem plantação).
 * Sem período, conta tudo o que já foi lançado nela. As diárias azuis, ainda
 * a confirmar, já entram.
 */
export async function custosDasPlantacoes(periodo?: { inicio: string; fim: string }): Promise<Map<string, CustosPlantacao>> {
  const ini = periodo?.inicio ?? "0001-01-01";
  const fim = periodo?.fim ?? "9999-12-31";
  type Linha = { setor_id: string | null; tipo: string; valor: number; qtd: number };
  const linhas = await sql<Linha[]>`
    select setor_id, 'diarias' as tipo, sum(valor) as valor, sum(case when meia then 0.5 else 1 end)::float as qtd
      from colaborador_dias where data between ${ini} and ${fim} group by setor_id
    union all
    select setor_id, 'comida', sum(valor), count(*)::float
      from alimentacao_refeicoes where data between ${ini} and ${fim} group by setor_id
    union all
    select setor_id, 'maquinas', sum(custo), coalesce(sum(quantidade) filter (where cobranca = 'percentual'), 0)::float
      from maquina_usos where data between ${ini} and ${fim} group by setor_id
    union all
    select m.setor_id, 'insumo:' || i.categoria, sum(m.valor_total), sum(m.quantidade)::float
      from insumo_movimentos m join insumos i on i.id = m.insumo_id
      where m.tipo = 'saida' and i.categoria <> 'combustivel' -- diesel é só conferência (a hora da máquina já inclui)
        and m.data between ${ini} and ${fim} group by m.setor_id, i.categoria
    union all
    select setor_id, 'outros', sum(valor), count(*)::float
      from setor_gastos where data between ${ini} and ${fim} group by setor_id`;

  const mapa = new Map<string, CustosPlantacao>();
  for (const l of linhas) {
    const chave = l.setor_id ?? "";
    const c = mapa.get(chave) ?? vazio();
    const valor = Number(l.valor) || 0;
    if (l.tipo === "diarias") {
      c.diarias += valor;
      c.dias += l.qtd;
    } else if (l.tipo === "comida") {
      c.comida += valor;
      c.quentinhas += l.qtd;
    } else if (l.tipo === "maquinas") {
      c.maquinas += valor;
      c.sacos_colhidos += l.qtd;
    } else if (l.tipo === "outros") {
      c.outros += valor;
    } else {
      const cat = l.tipo.slice("insumo:".length) as CategoriaInsumo;
      c.insumos[cat] = (c.insumos[cat] ?? 0) + valor;
    }
    c.total += valor;
    mapa.set(chave, c);
  }
  return mapa;
}

export function custoVazio(): CustosPlantacao {
  return vazio();
}
