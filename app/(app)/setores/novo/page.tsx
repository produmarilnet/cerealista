import { exigirUsuario } from "@/lib/auth";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarSetor } from "../actions";
import { CamposSetor } from "../campos-setor";

export default async function NovoSetorPage() {
  await exigirUsuario("gerenciarSetores");
  return (
    <>
      <Voltar href="/setores">Setores</Voltar>
      <Titulo>Nova plantação</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarSetor.bind(null, null)} textoBotao="Cadastrar plantação">
          <CamposSetor />
        </Assistente>
      </Cartao>
    </>
  );
}
