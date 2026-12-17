import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { textoCobranca, textoLeitura, textoQuantidade } from "@/lib/maquinas";
import { listarSetores, nomesDosSetores } from "@/lib/setores";
import type { MaquinaComLeitura } from "@/lib/types";
import { formatarData, formatarDinheiro, hoje, limitesDoMes, nomeDoMes } from "@/lib/utils";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { Voltar } from "@/components/navegar";

type Linha = MaquinaComLeitura & { horas_mes: number; gasto_mes: number; em_servico: "trabalhando" | "pausado" | null };

/** As máquinas: o relógio de cada uma, o que trabalharam e o que custaram no mês. */
export default async function MaquinasPage() {
  const eu = await exigirUsuario("verMaquinas");
  const dia = hoje();
  const { inicio, fim } = limitesDoMes(dia.slice(0, 7));
  const [maquinas, setores] = await Promise.all([
    sql<Linha[]>`
      select m.*,
        coalesce((select sum(u.quantidade) from maquina_usos u where u.maquina_id = m.id and u.data between ${inicio} and ${fim}), 0)::float as horas_mes,
        coalesce((select sum(d.valor) from maquina_despesas d where d.maquina_id = m.id and d.data between ${inicio} and ${fim}), 0)
          + coalesce((select sum(x.valor_total) from insumo_movimentos x where x.maquina_id = m.id and x.tipo = 'saida' and x.data between ${inicio} and ${fim}), 0) as gasto_mes,
        (select case when exists (select 1 from maquina_servico_pausas p where p.servico_id = s.id and p.voltou_em is null) then 'pausado' else 'trabalhando' end
           from maquina_servicos s where s.maquina_id = m.id and s.finalizado_em is null) as em_servico
      from v_maquinas m order by m.ativo desc, m.nome`,
    listarSetores(),
  ]);
  const nomeSetor = nomesDosSetores(setores);
  const verGasto = pode(eu.papel, "gerenciarMaquinas");

  return (
    <>
      <Voltar href="/">Início</Voltar>
      <Titulo
        acao={
          pode(eu.papel, "gerenciarMaquinas") && (
            <Link href="/maquinas/nova" className={classeBotao()}>
              <Plus className="h-4 w-4" />
              Nova máquina
            </Link>
          )
        }
      >
        Máquinas
      </Titulo>
      <p className="-mt-2 mb-4 text-sm text-stone-500">
        Toque na máquina para lançar o uso do dia{verGasto && " e os gastos"}. Os números são de {nomeDoMes(dia.slice(0, 7)).toLowerCase()}.
      </p>
      <Cartao className="p-0">
        {maquinas.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-stone-500">Nenhuma máquina cadastrada ainda.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {maquinas.map((m) => (
              <li key={m.id}>
                <Link href={`/maquinas/${m.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={m.ativo ? "font-medium" : "text-stone-400"}>{m.nome}</span>
                      {!m.ativo && <Etiqueta cor="cinza">Fora de uso</Etiqueta>}
                      {m.em_servico === "trabalhando" && <Etiqueta cor="verde">Trabalhando</Etiqueta>}
                      {m.em_servico === "pausado" && <Etiqueta cor="amarelo">Pausada</Etiqueta>}
                    </div>
                    <div className="text-sm text-stone-500">
                      {[m.tipo, verGasto && textoCobranca(m), m.setor_id && nomeSetor.get(m.setor_id), textoLeitura(m.leitura_atual, m.controle), m.ultimo_uso && `último uso ${formatarData(m.ultimo_uso)}`]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    {(m.horas_mes > 0 || m.gasto_mes > 0) && (
                      <div className="text-sm">
                        {textoQuantidade(m.horas_mes, m.cobranca)} no mês
                        {verGasto && m.gasto_mes > 0 && <span className="text-stone-600"> · gastos {formatarDinheiro(m.gasto_mes)}</span>}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}
