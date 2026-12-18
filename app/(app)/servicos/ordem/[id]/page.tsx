import { redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { textoLeitura } from "@/lib/servicos";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { iniciarOrdem } from "../../actions";
import { CamposLeitura } from "../../campos-leitura";
import { ordensEsperando } from "../../dados";

/** Iniciar a ordem: a máquina, a plantação e o serviço já vêm dela; só falta o horímetro. */
export default async function IniciarOrdemPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("operarMaquina");
  const [o] = await ordensEsperando(eu, params.id);
  // já iniciada, cancelada ou de outro operador
  if (!o) redirect("/servicos");
  const km = o.controle === "km";
  return (
    <>
      <Voltar href="/servicos">Serviço das máquinas</Voltar>
      <Titulo>Iniciar {o.maquina}</Titulo>
      <p className="-mt-2 mb-4 text-sm text-stone-600">
        {[o.setor, eu.papel !== "operador" && o.colaborador, o.descricao].filter(Boolean).join(" · ")}
      </p>
      <Cartao className="max-w-xl">
        <Assistente acao={iniciarOrdem.bind(null, o.id)} textoBotao="Iniciar">
          <CamposLeitura
            titulo={km ? "KM inicial" : "Horímetro inicial"}
            rotulo={km ? "KM do painel agora" : "Horímetro agora"}
            dica={`A última leitura anotada foi ${textoLeitura(o.leitura_atual)}. Confira no painel da máquina.`}
            inicial={o.leitura_atual}
          />
        </Assistente>
      </Cartao>
    </>
  );
}
