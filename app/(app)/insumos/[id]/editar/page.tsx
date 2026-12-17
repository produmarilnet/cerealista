import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Insumo } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarInsumo } from "../../actions";
import { CamposInsumo } from "../../campos-insumo";

export default async function EditarInsumoPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarInsumos");
  const [i] = await sql<Insumo[]>`select * from insumos where id = ${params.id}`.catch(() => []);
  if (!i) notFound();
  return (
    <>
      <Voltar href={`/insumos/${i.id}`}>{i.nome}</Voltar>
      <Titulo>Corrigir {i.nome}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarInsumo.bind(null, i.id)} textoBotao="Salvar" comecarNaConferencia>
          <CamposInsumo insumo={i} />
        </Assistente>
      </Cartao>
    </>
  );
}
