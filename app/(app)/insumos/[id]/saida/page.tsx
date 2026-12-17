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
import { lancarSaida } from "../../actions";
import { CamposSaida } from "../../campos-saida";

export default async function SaidaInsumoPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("lancarInsumo");
  const [i] = await sql<InsumoComSaldo[]>`select * from v_insumos where id = ${params.id}`.catch(() => []);
  if (!i) notFound();
  const [setores, maquinas] = await Promise.all([
    listarSetores(),
    sql<{ id: string; nome: string }[]>`select id, nome from maquinas where ativo order by nome`,
  ]);
  return (
    <>
      <Voltar href={`/insumos/${i.id}`}>{i.nome}</Voltar>
      <Titulo>{i.categoria === "combustivel" ? `Abastecer com ${i.nome}` : `Usar ${i.nome} na plantação`}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarSaida.bind(null, "insumo")} textoBotao="Lançar">
          <CamposSaida insumos={[i]} setores={setores} maquinas={maquinas} insumoFixo={i.id} hoje={hoje()} verPreco={pode(eu.papel, "gerenciarInsumos")} />
        </Assistente>
      </Cartao>
    </>
  );
}
