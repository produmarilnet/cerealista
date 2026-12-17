import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Maquina } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { lancarDespesa } from "../../actions";
import { CamposDespesa, type Combustivel } from "./campos-despesa";

export default async function LancarDespesaPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarMaquinas");
  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${params.id}`.catch(() => []);
  if (!m) notFound();
  const dia = hoje();
  // o diesel do estoque (Insumos): o preço do litro é o médio das notas lançadas
  const combustiveis = await sql<Combustivel[]>`
    select id, nome, unidade, saldo, preco_medio from v_insumos where categoria = 'combustivel' and ativo order by nome`;
  return (
    <>
      <Voltar href={`/maquinas/${m.id}`}>{m.nome}</Voltar>
      <Titulo>Lançar gasto</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarDespesa.bind(null, m.id)} textoBotao="Lançar gasto">
          <CamposDespesa hoje={dia} combustiveis={combustiveis} />
        </Assistente>
      </Cartao>
    </>
  );
}
