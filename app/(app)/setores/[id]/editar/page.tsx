import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Plantacao } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarSetor } from "../../actions";
import { CamposSetor } from "../../campos-setor";

export default async function EditarSetorPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarSetores");
  const [setor] = await sql<Plantacao[]>`select * from setores where id = ${params.id}`.catch(() => []);
  if (!setor) notFound();
  return (
    <>
      <Voltar href={`/setores/${setor.id}`}>{setor.nome}</Voltar>
      <Titulo>Corrigir {setor.nome}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarSetor.bind(null, setor.id)} textoBotao="Salvar" comecarNaConferencia>
          <CamposSetor setor={setor} />
        </Assistente>
      </Cartao>
    </>
  );
}
