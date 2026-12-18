import { exigirUsuario } from "@/lib/auth";
import { listarSetores } from "@/lib/setores";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarColaborador } from "../actions";
import { CamposColaborador } from "../campos-colaborador";

/** ?de=alimentacao: veio do botão "Colaborador" da Presença e comida. ?nome=: já vem escrito (pessoa da comida sem ficha). */
export default async function NovoColaboradorPage({ searchParams }: { searchParams: { de?: string; nome?: string } }) {
  await exigirUsuario("gerenciarColaboradores");
  const setores = await listarSetores();
  const daComida = searchParams.de === "alimentacao";
  return (
    <>
      {daComida ? <Voltar href="/alimentacao">Presença e comida</Voltar> : <Voltar href="/colaboradores">Colaboradores</Voltar>}
      <Titulo>Novo colaborador</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarColaborador.bind(null, null)} textoBotao="Cadastrar colaborador">
          <CamposColaborador setores={setores} nomeInicial={searchParams.nome?.slice(0, 120)} />
        </Assistente>
      </Cartao>
    </>
  );
}
