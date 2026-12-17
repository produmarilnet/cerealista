import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { NOME_CATEGORIA_PLURAL, textoQtd } from "@/lib/insumos";
import { CATEGORIAS_INSUMO, type InsumoComSaldo } from "@/lib/types";
import { cn, formatarDinheiro } from "@/lib/utils";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { Voltar } from "@/components/navegar";

/** O depósito: quanto tem de cada semente, adubo, ureia, defensivo e combustível. */
export default async function InsumosPage({ searchParams }: { searchParams: { todos?: string } }) {
  const eu = await exigirUsuario("verInsumos");
  const verPreco = pode(eu.papel, "gerenciarInsumos");
  const todos = searchParams.todos === "1";
  const insumos = await sql<InsumoComSaldo[]>`
    select * from v_insumos where ativo or ${todos} order by ativo desc, nome`;

  return (
    <>
      <Voltar href="/">Início</Voltar>
      <Titulo
        acao={
          verPreco && (
            <Link href="/insumos/novo" className={classeBotao()}>
              <Plus className="h-4 w-4" />
              Novo insumo
            </Link>
          )
        }
      >
        Insumos
      </Titulo>
      <p className="-mt-2 mb-4 text-sm text-stone-500">
        Semente, adubo, ureia, defensivo e combustível. A compra entra no saldo; o uso na plantação sai do saldo e vira
        custo dela{verPreco && " pelo preço médio das compras"}. O combustível é só conferência: o abastecimento se lança por
        máquina e não entra no custo da plantação.
      </p>

      {insumos.length === 0 ? (
        <Cartao>
          <p className="py-6 text-center text-sm text-stone-500">Nenhum insumo cadastrado ainda.</p>
        </Cartao>
      ) : (
        <div className="flex flex-col gap-4">
          {CATEGORIAS_INSUMO.map((cat) => {
            const doTipo = insumos.filter((i) => i.categoria === cat);
            if (doTipo.length === 0) return null;
            return (
              <Cartao key={cat} className="p-0">
                <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold uppercase tracking-wide text-stone-500">
                  {NOME_CATEGORIA_PLURAL[cat]}
                </h2>
                <ul className="divide-y divide-stone-100">
                  {doTipo.map((i) => (
                    <li key={i.id}>
                      <Link href={`/insumos/${i.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={i.ativo ? "font-medium" : "text-stone-400"}>{i.nome}</span>
                            {!i.ativo && <Etiqueta cor="cinza">Fora da lista</Etiqueta>}
                          </div>
                          {verPreco && i.preco_medio > 0 && (
                            <div className="text-xs text-stone-500">
                              preço médio {formatarDinheiro(i.preco_medio)} por {i.unidade}
                            </div>
                          )}
                        </div>
                        <span className={cn("text-right font-semibold", i.saldo < 0 && "text-red-700")}>{textoQtd(i.saldo, i.unidade)}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Cartao>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-sm">
        <Link href={todos ? "/insumos" : "/insumos?todos=1"} className="text-marca-700 underline">
          {todos ? "Esconder os que saíram da lista" : "Mostrar também os que saíram da lista"}
        </Link>
      </p>
    </>
  );
}
