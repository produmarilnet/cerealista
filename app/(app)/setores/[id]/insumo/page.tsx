import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { listarSetores } from "@/lib/setores";
import type { InsumoComSaldo } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { lancarSaida } from "../../../insumos/actions";
import { CamposSaida } from "../../../insumos/campos-saida";

export default async function InsumoNaPlantacaoPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("lancarInsumo");
  const setores = await listarSetores();
  const p = setores.find((s) => s.id === params.id);
  if (!p) notFound();
  const [insumos, maquinas] = await Promise.all([
    sql<InsumoComSaldo[]>`select * from v_insumos where ativo and categoria <> 'combustivel' order by categoria, nome`,
    sql<{ id: string; nome: string }[]>`select id, nome from maquinas where ativo order by nome`,
  ]);
  return (
    <>
      <Voltar href={`/setores/${p.id}`}>{p.nome}</Voltar>
      <Titulo>Insumo em {p.nome}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarSaida.bind(null, "plantacao")} textoBotao="Lançar">
          <CamposSaida insumos={insumos} setores={setores} maquinas={maquinas} setorFixo={p.id} hoje={hoje()} verPreco={pode(eu.papel, "gerenciarInsumos")} />
        </Assistente>
      </Cartao>
    </>
  );
}
