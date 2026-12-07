import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import type { Maquina } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarMaquina } from "../../actions";
import { CamposMaquina } from "../../campos-maquina";

export default async function EditarMaquinaPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarMaquinas");
  const [maquina] = await sql<Maquina[]>`select * from maquinas where id = ${params.id}`.catch(() => []);
  if (!maquina) notFound();
  const setores = await listarSetores();
  return (
    <>
      <Voltar href={`/maquinas/${maquina.id}`}>{maquina.nome}</Voltar>
      <Titulo>Corrigir o cadastro</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarMaquina.bind(null, maquina.id)} textoBotao="Salvar correção" comecarNaConferencia>
          <CamposMaquina maquina={maquina} setores={setores} />
        </Assistente>
      </Cartao>
    </>
  );
}
