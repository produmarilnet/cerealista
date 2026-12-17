import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Pencil } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { NOME_CATEGORIA, textoQtd } from "@/lib/insumos";
import type { InsumoComSaldo, MovimentoInsumo } from "@/lib/types";
import { cn, formatarData, formatarDinheiro } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { Voltar } from "@/components/navegar";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { ativarInsumo, excluirMovimento } from "../actions";

type Linha = MovimentoInsumo & { setor_nome: string | null; maquina_nome: string | null };

export default async function FichaInsumoPage({ params }: { params: { id: string } }) {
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
        <Numero rotulo="Foi para as plantações" valor={textoQtd(i.saiu, i.unidade)} />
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
              Usar na plantação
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
                      · {m.tipo === "entrada" ? `compra${m.fornecedor ? ` de ${m.fornecedor}` : ""}` : (m.setor_nome ?? "sem plantação")}
                      {m.maquina_nome && ` · ${m.maquina_nome}`}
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

function Numero({ rotulo, valor, alerta }: { rotulo: string; valor: string; alerta?: boolean }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <div className="text-xs text-stone-500">{rotulo}</div>
      <div className={cn("font-semibold", alerta && "text-red-700")}>{valor}</div>
    </div>
  );
}
