import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Pencil } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { NOME_CATEGORIA, textoQtd } from "@/lib/insumos";
import { textoQuantidade } from "@/lib/maquinas";
import type { Cobranca, InsumoComSaldo, MovimentoInsumo } from "@/lib/types";
import { cn, formatarData, formatarDinheiro, formatarNumero, hoje, limitesDoMes, nomeDoMes } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { NavegarMes, Voltar, mesDaUrl } from "@/components/navegar";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { ativarInsumo, excluirMovimento } from "../actions";

type Linha = MovimentoInsumo & { setor_nome: string | null; maquina_nome: string | null };
type Conferencia = { id: string; nome: string; cobranca: Cobranca; litros: number; vezes: number; trabalhou: number };

export default async function FichaInsumoPage({ params, searchParams }: { params: { id: string }; searchParams: { mes?: string } }) {
  const eu = await exigirUsuario("verInsumos");
  const [i] = await sql<InsumoComSaldo[]>`select * from v_insumos where id = ${params.id}`.catch(() => []);
  if (!i) notFound();
  const verPreco = pode(eu.papel, "gerenciarInsumos");
  const lancar = pode(eu.papel, "lancarInsumo");
  const movimentos = await sql<Linha[]>`
    select m.*, s.nome as setor_nome, q.nome as maquina_nome
    from insumo_movimentos m
    left join setores s on s.id = m.setor_id
    left join maquinas q on q.id = m.maquina_id
    where m.insumo_id = ${i.id}
    order by m.data desc, m.criado_em desc
    limit 200`;

  // combustível não vira custo da plantação: aqui se confere o que comprou × o que cada máquina abasteceu × o que trabalhou
  const diesel = i.categoria === "combustivel";
  const mes = mesDaUrl(searchParams.mes, hoje());
  const { inicio, fim } = limitesDoMes(mes);
  const [conferencia, [comprado]] = diesel
    ? await Promise.all([
        sql<Conferencia[]>`
          with ab as (
            select maquina_id, sum(quantidade)::float as litros, count(*)::int as vezes
            from insumo_movimentos
            where insumo_id = ${i.id} and tipo = 'saida' and data between ${inicio} and ${fim}
            group by maquina_id
          ), tr as (
            select u.maquina_id, sum(u.quantidade)::float as trabalhou
            from maquina_usos u join maquinas m on m.id = u.maquina_id
            where u.cobranca = m.cobranca and u.data between ${inicio} and ${fim}
            group by u.maquina_id
          )
          select coalesce(m.id::text, '') as id, coalesce(m.nome, 'SEM MÁQUINA') as nome, coalesce(m.cobranca, 'hora') as cobranca,
                 ab.litros, ab.vezes, coalesce(tr.trabalhou, 0)::float as trabalhou
          from ab left join maquinas m on m.id = ab.maquina_id left join tr on tr.maquina_id = ab.maquina_id
          order by ab.litros desc`,
        sql<{ litros: number; valor: number }[]>`
          select coalesce(sum(quantidade), 0)::float as litros, coalesce(sum(valor_total), 0)::float as valor
          from insumo_movimentos
          where insumo_id = ${i.id} and tipo = 'entrada' and data between ${inicio} and ${fim}`,
      ])
    : [[], [{ litros: 0, valor: 0 }]];
  const abastecido = conferencia.reduce((t, x) => t + x.litros, 0);

  return (
    <>
      <Voltar href="/insumos">Insumos</Voltar>
      <Titulo
        acao={
          verPreco && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/insumos/${i.id}/editar`} className={classeBotao("secundario")}>
                <Pencil className="h-4 w-4" />
                Corrigir cadastro
              </Link>
              <BotaoAcao
                acao={ativarInsumo.bind(null, i.id, !i.ativo)}
                variante="fantasma"
                confirmar={i.ativo ? `Tirar ${i.nome} da lista? O que já foi usado continua nas plantações.` : undefined}
              >
                {i.ativo ? "Tirar da lista" : "Voltar à lista"}
              </BotaoAcao>
            </div>
          )
        }
      >
        {i.nome}
      </Titulo>
      <p className="-mt-2 mb-4 flex flex-wrap items-center gap-2 text-sm text-stone-500">
        {!i.ativo && <Etiqueta cor="cinza">Fora da lista</Etiqueta>}
        <span>{[NOME_CATEGORIA[i.categoria], `conta em ${i.unidade}`, i.observacoes].filter(Boolean).join(" · ")}</span>
      </p>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Numero rotulo="No depósito" valor={textoQtd(i.saldo, i.unidade)} alerta={i.saldo < 0} />
        <Numero rotulo="Entrou" valor={textoQtd(i.entrou, i.unidade)} />
        <Numero rotulo={diesel ? "Abastecido nas máquinas" : "Foi para as plantações"} valor={textoQtd(i.saiu, i.unidade)} />
        {verPreco && <Numero rotulo="Preço médio" valor={i.preco_medio ? `${formatarDinheiro(i.preco_medio)} / ${i.unidade}` : "sem compra"} />}
      </div>
      {i.saldo < 0 && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          Saiu mais do que entrou: falta lançar alguma compra.
        </p>
      )}

      {i.ativo && (
        <div className="mb-4 flex flex-wrap gap-2">
          {lancar && (
            <Link href={`/insumos/${i.id}/saida`} className={classeBotao()}>
              <ArrowUpFromLine className="h-4 w-4" />
              {diesel ? "Abastecer máquina" : "Usar na plantação"}
            </Link>
          )}
          {verPreco && (
            <Link href={`/insumos/${i.id}/entrada`} className={classeBotao("secundario")}>
              <ArrowDownToLine className="h-4 w-4" />
              Lançar compra
            </Link>
          )}
        </div>
      )}

      {diesel && (
        <Cartao className="mb-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Conferência</h2>
            <NavegarMes mes={mes} caminho={`/insumos/${i.id}`} />
          </div>
          <p className="mb-3 text-sm text-stone-500">
            Só para conferir: o diesel não entra no custo das plantações, porque o valor da hora da máquina já inclui.
          </p>
          <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Numero rotulo={`Comprado em ${nomeDoMes(mes).toLowerCase()}`} valor={textoQtd(comprado.litros, i.unidade)} />
            <Numero rotulo="Abastecido" valor={textoQtd(abastecido, i.unidade)} />
            {verPreco && comprado.valor > 0 && <Numero rotulo="Pago nas compras" valor={formatarDinheiro(comprado.valor)} />}
          </div>
          {conferencia.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhuma máquina abasteceu neste mês.</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {conferencia.map((x) => (
                <li key={x.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                  <span className="min-w-0 flex-1">
                    <strong>{x.nome}</strong>
                    <span className="text-stone-500">
                      {" "}
                      · {x.vezes} {x.vezes === 1 ? "abastecimento" : "abastecimentos"} · trabalhou{" "}
                      {x.trabalhou > 0 ? textoQuantidade(x.trabalhou, x.cobranca) : "nada lançado"}
                    </span>
                  </span>
                  <span className="text-stone-600">{consumo(x, i.unidade)}</span>
                  <span className="w-28 text-right font-medium">{textoQtd(x.litros, i.unidade)}</span>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      )}

      <Cartao>
        <h2 className="mb-2 font-semibold">Movimento</h2>
        {movimentos.length === 0 ? (
          <p className="text-sm text-stone-500">Nada lançado ainda.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {movimentos.map((m) => (
              <li key={m.id} className="flex items-start gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <div>
                    {formatarData(m.data)} ·{" "}
                    <strong className={cn(m.tipo === "entrada" ? "text-green-700" : "text-stone-900")}>
                      {m.tipo === "entrada" ? "+" : "−"} {textoQtd(m.quantidade, i.unidade)}
                    </strong>
                    <span className="text-stone-500">
                      {" "}
                      · {m.tipo === "entrada" ? `compra${m.fornecedor ? ` de ${m.fornecedor}` : ""}` : diesel ? `abasteceu ${m.maquina_nome ?? "sem máquina"}` : (m.setor_nome ?? "sem plantação")}
                      {!diesel && m.maquina_nome && ` · ${m.maquina_nome}`}
                    </span>
                  </div>
                  {m.descricao && <div className="text-stone-600">{m.descricao}</div>}
                </div>
                {verPreco && <span className="font-medium">{formatarDinheiro(m.valor_total)}</span>}
                {(m.tipo === "saida" ? lancar : verPreco) && (
                  <BotaoAcao acao={excluirMovimento.bind(null, m.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse lançamento?">
                    Apagar
                  </BotaoAcao>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}

/** Quanto a máquina gastou pelo que trabalhou: L/h no trator, km/L no caminhão, L/ha no drone… */
function consumo(x: Conferencia, unidade: string): string {
  if (x.trabalhou <= 0 || x.litros <= 0) return "";
  if (x.cobranca === "km") return `${formatarNumero(x.trabalhou / x.litros, 2)} km/${unidade}`;
  const por = { hora: "h", hectare: "ha", tonelada: "t", percentual: "saco" }[x.cobranca];
  return `${formatarNumero(x.litros / x.trabalhou, 2)} ${unidade}/${por}`;
}

function Numero({ rotulo, valor, alerta }: { rotulo: string; valor: string; alerta?: boolean }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <div className="text-xs text-stone-500">{rotulo}</div>
      <div className={cn("font-semibold", alerta && "text-red-700")}>{valor}</div>
    </div>
  );
}
