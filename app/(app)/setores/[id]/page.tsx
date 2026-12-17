import Link from "next/link";
import { notFound } from "next/navigation";
import { Package, Pencil, Receipt, Tractor, UtensilsCrossed } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { CATEGORIAS_DE_CUSTO, NOME_CATEGORIA_PLURAL, textoQtd } from "@/lib/insumos";
import { textoColheita, textoQuantidade } from "@/lib/maquinas";
import { custoVazio, custosDasPlantacoes } from "@/lib/setores";
import { type Cobranca, type GastoPlantacao, type Plantacao } from "@/lib/types";
import { cn, formatarData, formatarDinheiro, formatarNumero, hoje, limitesDoMes, nomeDoMes } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { NavegarMes, Voltar, mesDaUrl } from "@/components/navegar";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { excluirMovimento } from "../../insumos/actions";
import { excluirUso } from "../../maquinas/actions";
import { ativarSetor, excluirGasto } from "../actions";

type Uso = {
  id: string;
  maquina_id: string;
  maquina: string;
  data: string;
  quantidade: number;
  custo: number;
  cobranca: Cobranca;
  operador_nome: string | null;
  descricao: string | null;
  graneleiros: number | null;
  percentual: number | null;
  preco_saca: number | null;
};
type Saida = {
  id: string;
  insumo: string;
  unidade: string;
  data: string;
  quantidade: number;
  valor_total: number;
  maquina: string | null;
  descricao: string | null;
};
type Pessoa = { nome: string; dias: number; valor: number; azuis: number };

/** A plantação: tudo o que já custou, por tipo, e cada lançamento. */
export default async function PlantacaoPage({ params, searchParams }: { params: { id: string }; searchParams: { mes?: string } }) {
  const eu = await exigirUsuario("verSetores");
  const [p] = await sql<Plantacao[]>`select * from setores where id = ${params.id}`.catch(() => []);
  if (!p) notFound();

  // sem ?mes, a plantação inteira; com ?mes, só aquele mês
  const mes = searchParams.mes ? mesDaUrl(searchParams.mes, hoje()) : null;
  const periodo = mes ? limitesDoMes(mes) : { inicio: "0001-01-01", fim: "9999-12-31" };
  const gerenciar = pode(eu.papel, "gerenciarSetores");

  const [custos, usos, saidas, gastos, pessoas] = await Promise.all([
    custosDasPlantacoes(mes ? periodo : undefined),
    sql<Uso[]>`
      select u.id, u.maquina_id, m.nome as maquina, u.data, u.quantidade, u.custo, u.cobranca, u.operador_nome, u.descricao,
             u.graneleiros, u.percentual, u.preco_saca
      from maquina_usos u join maquinas m on m.id = u.maquina_id
      where u.setor_id = ${p.id} and u.data between ${periodo.inicio} and ${periodo.fim}
      order by u.data desc, u.criado_em desc limit 300`,
    sql<Saida[]>`
      select x.id, i.nome as insumo, i.unidade, x.data, x.quantidade, x.valor_total, q.nome as maquina, x.descricao
      from insumo_movimentos x join insumos i on i.id = x.insumo_id left join maquinas q on q.id = x.maquina_id
      where x.tipo = 'saida' and i.categoria <> 'combustivel' and x.setor_id = ${p.id} and x.data between ${periodo.inicio} and ${periodo.fim}
      order by x.data desc, x.criado_em desc limit 300`,
    sql<GastoPlantacao[]>`
      select * from setor_gastos where setor_id = ${p.id} and data between ${periodo.inicio} and ${periodo.fim}
      order by data desc, criado_em desc limit 300`,
    sql<Pessoa[]>`
      select c.nome, sum(case when d.meia then 0.5 else 1 end)::float as dias, sum(d.valor) as valor,
             count(*) filter (where d.a_confirmar)::int as azuis
      from colaborador_dias d join colaboradores c on c.id = d.colaborador_id
      where d.setor_id = ${p.id} and d.data between ${periodo.inicio} and ${periodo.fim}
      group by c.nome order by c.nome`,
  ]);
  const c = custos.get(p.id) ?? custoVazio();

  const linhas: { rotulo: string; valor: number; detalhe?: string }[] = [
    { rotulo: "Diárias", valor: c.diarias, detalhe: plural(c.dias, "dia", "dias") },
    { rotulo: "Comida", valor: c.comida, detalhe: plural(c.quentinhas, "quentinha", "quentinhas") },
    { rotulo: "Máquinas", valor: c.maquinas },
    ...CATEGORIAS_DE_CUSTO.map((cat) => ({ rotulo: NOME_CATEGORIA_PLURAL[cat], valor: c.insumos[cat] })),
    { rotulo: "Outros gastos", valor: c.outros },
  ];

  return (
    <>
      <Voltar href="/setores">Setores</Voltar>
      <Titulo
        acao={
          gerenciar && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/setores/${p.id}/editar`} className={classeBotao("secundario")}>
                <Pencil className="h-4 w-4" />
                Corrigir cadastro
              </Link>
              <BotaoAcao
                acao={ativarSetor.bind(null, p.id, !p.ativo)}
                variante="fantasma"
                confirmar={p.ativo ? `Encerrar ${p.nome}? Ela sai das listas de escolha, mas o que já foi lançado continua.` : undefined}
              >
                {p.ativo ? "Encerrar" : "Reabrir"}
              </BotaoAcao>
            </div>
          )
        }
      >
        {p.nome}
      </Titulo>
      <p className="-mt-2 mb-4 flex flex-wrap items-center gap-2 text-sm text-stone-500">
        {!p.ativo && <Etiqueta cor="cinza">Encerrada</Etiqueta>}
        <span>
          {[
            p.cultura,
            p.area_ha && `${formatarNumero(p.area_ha, 2)} ha`,
            p.safra && `safra ${p.safra}`,
            p.data_plantio && `plantio ${formatarData(p.data_plantio)}`,
            p.observacoes,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </p>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {mes ? (
          <div className="flex flex-wrap items-center gap-2">
            <NavegarMes mes={mes} caminho={`/setores/${p.id}`} />
            <Link href={`/setores/${p.id}`} className="text-sm text-marca-700 underline">
              ver a plantação inteira
            </Link>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium">Desde o começo</span>
            <Link href={`/setores/${p.id}?mes=${hoje().slice(0, 7)}`} className="text-marca-700 underline">
              ver mês a mês
            </Link>
          </div>
        )}
      </div>

      {p.ativo && (
        <div className="mb-4 flex flex-wrap gap-2">
          {pode(eu.papel, "lancarInsumo") && (
            <Link href={`/setores/${p.id}/insumo`} className={classeBotao()}>
              <Package className="h-4 w-4" />
              Lançar insumo
            </Link>
          )}
          {pode(eu.papel, "lancarUsoMaquina") && (
            <Link href={`/setores/${p.id}/maquina`} className={classeBotao("secundario")}>
              <Tractor className="h-4 w-4" />
              Máquina / colheita
            </Link>
          )}
          {pode(eu.papel, "marcarAlimentacao") && (
            <Link href="/alimentacao" className={classeBotao("secundario")}>
              <UtensilsCrossed className="h-4 w-4" />
              Presença e comida
            </Link>
          )}
          {gerenciar && (
            <Link href={`/setores/${p.id}/gasto`} className={classeBotao("secundario")}>
              <Receipt className="h-4 w-4" />
              Outro gasto
            </Link>
          )}
        </div>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Numero rotulo={mes ? `Custo em ${nomeDoMes(mes).toLowerCase()}` : "Custo da plantação"} valor={formatarDinheiro(c.total)} forte />
        {p.area_ha ? <Numero rotulo="Por hectare" valor={formatarDinheiro(c.total / p.area_ha)} /> : null}
        {c.sacos_colhidos > 0 && <Numero rotulo="Colhido (bruto)" valor={`${formatarNumero(c.sacos_colhidos)} sacos`} />}
        {c.sacos_colhidos > 0 && <Numero rotulo="Custo por saco colhido" valor={formatarDinheiro(c.total / c.sacos_colhidos)} />}
      </div>

      <Cartao className="mb-4">
        <h2 className="mb-2 font-semibold">Para onde foi o dinheiro</h2>
        <ul className="divide-y divide-stone-100 text-sm">
          {linhas.map((l) => (
            <li key={l.rotulo} className={cn("flex items-baseline gap-3 py-2", l.valor === 0 && "text-stone-400")}>
              <span className="flex-1">
                {l.rotulo}
                {l.detalhe && l.valor > 0 && <span className="text-xs text-stone-500"> · {l.detalhe}</span>}
              </span>
              {c.total > 0 && l.valor > 0 && <span className="text-xs text-stone-500">{formatarNumero((l.valor / c.total) * 100, 0)}%</span>}
              <span className="w-28 text-right font-medium">{formatarDinheiro(l.valor)}</span>
            </li>
          ))}
          <li className="flex gap-3 py-2 font-semibold">
            <span className="flex-1">Total</span>
            <span className="w-28 text-right">{formatarDinheiro(c.total)}</span>
          </li>
        </ul>
      </Cartao>

      <Cartao className="mb-4">
        <h2 className="mb-2 font-semibold">Máquinas e colheita</h2>
        {usos.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhuma máquina lançada.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {usos.map((u) => (
              <li key={u.id} className="flex items-start gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <div>
                    {formatarData(u.data)} · <strong>{u.maquina}</strong> · {textoQuantidade(u.quantidade, u.cobranca)}
                    {u.operador_nome && <span className="text-stone-500"> · {u.operador_nome}</span>}
                  </div>
                  {u.cobranca === "percentual" && <div className="text-xs text-stone-500">{textoColheita(u)}</div>}
                  {u.descricao && <div className="text-stone-600">{u.descricao}</div>}
                </div>
                <span className="font-medium">{formatarDinheiro(u.custo)}</span>
                {pode(eu.papel, "lancarUsoMaquina") && (
                  <BotaoAcao acao={excluirUso.bind(null, u.maquina_id, u.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse lançamento?">
                    Apagar
                  </BotaoAcao>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao className="mb-4">
        <h2 className="mb-2 font-semibold">Insumos</h2>
        {saidas.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhum insumo lançado.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {saidas.map((s) => (
              <li key={s.id} className="flex items-start gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <div>
                    {formatarData(s.data)} · <strong>{s.insumo}</strong> · {textoQtd(s.quantidade, s.unidade)}
                    {s.maquina && <span className="text-stone-500"> · {s.maquina}</span>}
                  </div>
                  {s.descricao && <div className="text-stone-600">{s.descricao}</div>}
                </div>
                <span className="font-medium">{formatarDinheiro(s.valor_total)}</span>
                {pode(eu.papel, "lancarInsumo") && (
                  <BotaoAcao acao={excluirMovimento.bind(null, s.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse lançamento? O insumo volta para o depósito.">
                    Apagar
                  </BotaoAcao>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      <Cartao className="mb-4">
        <h2 className="mb-2 font-semibold">Gente</h2>
        {pessoas.length === 0 ? (
          <p className="text-sm text-stone-500">Ninguém trabalhou aqui ainda. A presença se marca em Presença e comida.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {pessoas.map((x) => (
              <li key={x.nome} className="flex items-baseline gap-3 py-2">
                <span className="flex-1">
                  {x.nome}
                  {x.azuis > 0 && <span className="text-xs text-sky-700"> · {x.azuis} a confirmar</span>}
                </span>
                <span className="text-stone-600">{plural(x.dias, "dia", "dias")}</span>
                <span className="w-28 text-right font-medium">{formatarDinheiro(x.valor)}</span>
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {(gastos.length > 0 || gerenciar) && (
        <Cartao>
          <h2 className="mb-2 font-semibold">Outros gastos</h2>
          {gastos.length === 0 ? (
            <p className="text-sm text-stone-500">Arrendamento, análise de solo, serviço de terceiro… nada lançado.</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {gastos.map((g) => (
                <li key={g.id} className="flex items-start gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div>
                      {formatarData(g.data)} · <strong>{g.categoria}</strong>
                      {g.fornecedor && <span className="text-stone-500"> · {g.fornecedor}</span>}
                    </div>
                    {g.descricao && <div className="text-stone-600">{g.descricao}</div>}
                  </div>
                  <span className="font-medium">{formatarDinheiro(g.valor)}</span>
                  {gerenciar && (
                    <BotaoAcao acao={excluirGasto.bind(null, p.id, g.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse gasto?">
                      Apagar
                    </BotaoAcao>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      )}
    </>
  );
}

/** 1 → "1 dia"; 0,5 → "0,5 dia"; 2 → "2 dias". */
function plural(n: number, um: string, varios: string): string {
  return `${formatarNumero(n)} ${n > 0 && n <= 1 ? um : varios}`;
}

function Numero({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className={cn("rounded-lg px-3 py-2", forte ? "bg-marca-50" : "bg-stone-50")}>
      <div className="text-xs text-stone-500">{rotulo}</div>
      <div className={cn("font-semibold", forte && "text-lg text-marca-800")}>{valor}</div>
    </div>
  );
}
