import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { NOME_COBRANCA, textoCobranca } from "@/lib/maquinas";
import type { Maquina } from "@/lib/types";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";

/** Da plantação: escolhe a máquina e cai no lançamento dela, já com a plantação marcada. */
export default async function MaquinaNaPlantacaoPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("lancarUsoMaquina");
  const [p] = await sql<{ id: string; nome: string }[]>`select id, nome from setores where id = ${params.id} and ativo`.catch(() => []);
  if (!p) notFound();
  const maquinas = await sql<Maquina[]>`select * from maquinas where ativo order by (cobranca = 'percentual') desc, nome`;
  const verValor = pode(eu.papel, "gerenciarMaquinas");
  return (
    <>
      <Voltar href={`/setores/${p.id}`}>{p.nome}</Voltar>
      <Titulo>Que máquina trabalhou?</Titulo>
      <Cartao className="max-w-xl p-0">
        {maquinas.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-stone-500">Nenhuma máquina cadastrada.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {maquinas.map((m) => (
              <li key={m.id}>
                <Link href={`/maquinas/${m.id}/uso?setor=${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{m.nome}</div>
                    <div className="text-sm text-stone-500">
                      {[m.tipo, verValor ? textoCobranca(m) : NOME_COBRANCA[m.cobranca]].filter(Boolean).join(" · ")}
                    </div>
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
