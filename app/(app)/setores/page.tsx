import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { formatarDinheiro, formatarNumero, hoje, limitesDoMes } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { NavegarMes, mesDaUrl } from "@/components/navegar";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { ativarSetor } from "./actions";

type Linha = {
  id: string | null;
  nome: string;
  ativo: boolean;
  diarias: number; // dias trabalhados (meia = 0,5)
  valor_diarias: number;
  refeicoes: number;
  valor_comida: number;
  horas: number;
  valor_maquinas: number;
};

/**
 * O custo de cada setor no mês: a mão de obra (diárias, inclusive as azuis
 * ainda a confirmar), a comida e as máquinas (horas × valor da hora).
 */
export default async function SetoresPage({ searchParams }: { searchParams: { mes?: string } }) {
  const eu = await exigirUsuario("verSetores");
  const mes = mesDaUrl(searchParams.mes, hoje());
  const { inicio, fim } = limitesDoMes(mes);
  const gerenciar = pode(eu.papel, "gerenciarSetores");

  const linhas = await sql<Linha[]>`
    with d as (
      select setor_id, sum(case when meia then 0.5 else 1 end) as diarias, sum(valor) as valor
      from colaborador_dias where data between ${inicio} and ${fim} group by setor_id
    ), r as (
      select setor_id, count(*) as refeicoes, sum(valor) as valor
      from alimentacao_refeicoes where data between ${inicio} and ${fim} group by setor_id
    ), m as (
      select setor_id, sum(quantidade) as horas, sum(custo) as valor
      from maquina_usos where data between ${inicio} and ${fim} group by setor_id
    ), todos as (
      select id, nome, ativo from setores
      union all
      select null, 'SEM SETOR', true
    )
    select t.id, t.nome, t.ativo,
      coalesce(d.diarias, 0)::float as diarias, coalesce(d.valor, 0) as valor_diarias,
      coalesce(r.refeicoes, 0)::int as refeicoes, coalesce(r.valor, 0) as valor_comida,
      coalesce(m.horas, 0)::float as horas, coalesce(m.valor, 0) as valor_maquinas
    from todos t
    left join d on d.setor_id is not distinct from t.id
    left join r on r.setor_id is not distinct from t.id
    left join m on m.setor_id is not distinct from t.id
    order by t.id is null, t.ativo desc, t.nome`;

  const visiveis = linhas.filter(
    (l) => l.id !== null || l.valor_diarias + l.valor_comida + l.valor_maquinas + l.refeicoes + l.diarias + l.horas > 0,
  );
  const total = (l: Linha) => Number(l.valor_diarias) + Number(l.valor_comida) + Number(l.valor_maquinas);
  const geral = visiveis.reduce((s, l) => s + total(l), 0);

  return (
    <>
      <Titulo
        acao={
          gerenciar && (
            <Link href="/setores/novo" className={classeBotao()}>
              <Plus className="h-4 w-4" />
              Novo setor
            </Link>
          )
        }
      >
        Setores
      </Titulo>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <NavegarMes mes={mes} caminho="/setores" />
        <span className="text-sm text-stone-600">
          Custo do mês: <strong>{formatarDinheiro(geral)}</strong>
        </span>
      </div>
      <p className="mb-4 text-sm text-stone-500">
        Quanto cada setor custou no mês: as diárias de quem trabalhou nele (as azuis, ainda a confirmar, já entram), as
        quentinhas e as horas das máquinas pelo valor da hora.
      </p>

      <div className="flex flex-col gap-3">
        {visiveis.map((l) => (
          <Cartao key={l.id ?? "sem"} className={l.ativo ? "" : "opacity-60"}>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto font-semibold">
                {l.nome} {!l.ativo && <Etiqueta cor="cinza">Desativado</Etiqueta>}
              </h2>
              <span className="font-semibold">{formatarDinheiro(total(l))}</span>
            </div>
            <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
              <Item rotulo="Diárias" valor={formatarDinheiro(l.valor_diarias)} detalhe={`${formatarNumero(l.diarias)} dias`} />
              <Item rotulo="Comida" valor={formatarDinheiro(l.valor_comida)} detalhe={`${l.refeicoes} quentinhas`} />
              <Item rotulo="Máquinas" valor={formatarDinheiro(l.valor_maquinas)} detalhe={`${formatarNumero(l.horas)} h/km`} />
            </dl>
            {gerenciar && l.id && (
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/setores/${l.id}/editar`} className={classeBotao("secundario")}>
                  <Pencil className="h-4 w-4" />
                  Renomear
                </Link>
                <BotaoAcao
                  acao={ativarSetor.bind(null, l.id, !l.ativo)}
                  variante="fantasma"
                  confirmar={l.ativo ? `Desativar ${l.nome}? Ele sai das listas de escolha, mas o que já foi lançado continua.` : undefined}
                >
                  {l.ativo ? "Desativar" : "Reativar"}
                </BotaoAcao>
              </div>
            )}
          </Cartao>
        ))}
      </div>
    </>
  );
}

function Item({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <dt className="text-xs text-stone-500">{rotulo}</dt>
      <dd className="font-medium">{valor}</dd>
      <dd className="text-xs text-stone-500">{detalhe}</dd>
    </div>
  );
}
