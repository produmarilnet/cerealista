import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import type { Colaborador } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarColaborador } from "../../actions";
import { CamposColaborador } from "../../campos-colaborador";

export default async function EditarColaboradorPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarColaboradores");
  const [colaborador] = await sql<Colaborador[]>`select * from colaboradores where id = ${params.id}`.catch(() => []);
  if (!colaborador) notFound();
  const setores = await listarSetores();
  return (
    <>
      <Voltar href={`/colaboradores/${colaborador.id}`}>{colaborador.nome}</Voltar>
      <Titulo>Corrigir o cadastro</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarColaborador.bind(null, colaborador.id)} textoBotao="Salvar correção" comecarNaConferencia>
          <CamposColaborador colaborador={colaborador} setores={setores} />
        </Assistente>
      </Cartao>
    </>
  );
}
