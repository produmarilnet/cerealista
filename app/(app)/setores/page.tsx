import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { custoVazio, custosDasPlantacoes } from "@/lib/setores";
import type { Plantacao } from "@/lib/types";
import { formatarData, formatarDinheiro, formatarNumero } from "@/lib/utils";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { Voltar } from "@/components/navegar";

/**
 * Os setores são as plantações. Cada uma mostra tudo o que já custou: gente,
 * comida, máquinas, insumos e outros gastos — e quanto sai por hectare.
 */
export default async function SetoresPage() {
  const eu = await exigirUsuario("verSetores");
  const gerenciar = pode(eu.papel, "gerenciarSetores");
  const [plantacoes, custos] = await Promise.all([
    sql<Plantacao[]>`select * from setores order by ativo desc, nome`,
    custosDasPlantacoes(),
  ]);
  const semPlantacao = custos.get("");
  const geral = plantacoes.filter((p) => p.ativo).reduce((s, p) => s + (custos.get(p.id)?.total ?? 0), 0);

  return (
    <>
      <Voltar href="/">Início</Voltar>
      <Titulo
        acao={
          gerenciar && (
            <Link href="/setores/novo" className={classeBotao()}>
              <Plus className="h-4 w-4" />
              Nova plantação
            </Link>
          )
        }
      >
        Setores · plantações
      </Titulo>
      <p className="-mt-2 mb-4 text-sm text-stone-500">
        Cada setor é uma plantação (ex.: Arroz no Marquinho). Tudo o que vai para ela vira custo: diárias e comida de quem
        trabalhou, máquinas, sementes, adubo, ureia, defensivos e outros gastos. O diesel fica à parte, só para conferência (a hora da máquina já inclui).
        {geral > 0 && (
          <>
            {" "}
            Em andamento: <strong className="text-stone-800">{formatarDinheiro(geral)}</strong>.
          </>
        )}
      </p>

      {plantacoes.length === 0 ? (
        <Cartao>
          <p className="py-6 text-center text-sm text-stone-500">
            Nenhuma plantação cadastrada ainda.
            {gerenciar && (
              <>
                {" "}
                <Link href="/setores/novo" className="text-marca-700 underline">
                  Cadastrar a primeira
                </Link>
                .
              </>
            )}
          </p>
        </Cartao>
      ) : (
        <div className="flex flex-col gap-3">
          {plantacoes.map((p) => {
            const c = custos.get(p.id) ?? custoVazio();
            const insumos = Object.values(c.insumos).reduce((s, v) => s + v, 0);
            return (
              <Link key={p.id} href={`/setores/${p.id}`} className={p.ativo ? "" : "opacity-60"}>
                <Cartao className="hover:bg-stone-50">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h2 className="mr-auto font-semibold">
                      {p.nome} {!p.ativo && <Etiqueta cor="cinza">Encerrada</Etiqueta>}
                    </h2>
                    <span className="font-semibold">{formatarDinheiro(c.total)}</span>
                    <ChevronRight className="h-4 w-4 text-stone-400" />
                  </div>
                  <p className="mb-2 text-sm text-stone-500">
                    {[
                      p.cultura,
                      p.area_ha && `${formatarNumero(p.area_ha, 2)} ha`,
                      p.safra && `safra ${p.safra}`,
                      p.data_plantio && `plantio ${formatarData(p.data_plantio)}`,
                      p.area_ha && c.total > 0 && `${formatarDinheiro(c.total / p.area_ha)} por ha`,
                      c.sacos_colhidos > 0 && `${formatarNumero(c.sacos_colhidos)} sacos colhidos`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                    <Item rotulo="Gente e comida" valor={c.diarias + c.comida} />
                    <Item rotulo="Máquinas" valor={c.maquinas} />
                    <Item rotulo="Insumos" valor={insumos} />
                    <Item rotulo="Outros gastos" valor={c.outros} />
                  </dl>
                </Cartao>
              </Link>
            );
          })}
        </div>
      )}

      {semPlantacao && semPlantacao.total > 0 && (
        <p className="mt-4 text-sm text-stone-500">
          Lançado sem plantação: <strong>{formatarDinheiro(semPlantacao.total)}</strong> (diárias, comida, máquinas ou insumos de
          antes da mudança ou sem plantação escolhida).
        </p>
      )}
    </>
  );
}

function Item({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <dt className="text-xs text-stone-500">{rotulo}</dt>
      <dd className="font-medium">{formatarDinheiro(valor)}</dd>
    </div>
  );
}
