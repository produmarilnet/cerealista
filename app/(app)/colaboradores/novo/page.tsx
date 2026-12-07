import { exigirUsuario } from "@/lib/auth";
import { listarSetores } from "@/lib/setores";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarColaborador } from "../actions";
import { CamposColaborador } from "../campos-colaborador";

export default async function NovoColaboradorPage() {
  await exigirUsuario("gerenciarColaboradores");
  const setores = await listarSetores();
  return (
    <>
      <Voltar href="/colaboradores">Colaboradores</Voltar>
      <Titulo>Novo colaborador</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarColaborador.bind(null, null)} textoBotao="Cadastrar colaborador">
          <CamposColaborador setores={setores} />
        </Assistente>
      </Cartao>
    </>
  );
}
