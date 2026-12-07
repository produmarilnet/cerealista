import { exigirUsuario } from "@/lib/auth";
import { listarSetores } from "@/lib/setores";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarMaquina } from "../actions";
import { CamposMaquina } from "../campos-maquina";

export default async function NovaMaquinaPage() {
  await exigirUsuario("gerenciarMaquinas");
  const setores = await listarSetores();
  return (
    <>
      <Voltar href="/maquinas">Máquinas</Voltar>
      <Titulo>Nova máquina</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarMaquina.bind(null, null)} textoBotao="Cadastrar máquina">
          <CamposMaquina setores={setores} />
        </Assistente>
      </Cartao>
    </>
  );
}
