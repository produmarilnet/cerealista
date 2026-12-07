import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Setor } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarSetor } from "../../actions";
import { CamposSetor } from "../../campos-setor";

export default async function EditarSetorPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarSetores");
  const [setor] = await sql<Setor[]>`select id, nome, ativo from setores where id = ${params.id}`.catch(() => []);
  if (!setor) notFound();
  return (
    <>
      <Voltar href="/setores">Setores</Voltar>
      <Titulo>Renomear {setor.nome}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarSetor.bind(null, setor.id)} textoBotao="Salvar" comecarNaConferencia>
          <CamposSetor nome={setor.nome} />
        </Assistente>
      </Cartao>
    </>
  );
}
