import { notFound, redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { horaDe, textoLeitura } from "@/lib/servicos";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { continuarServico } from "../../actions";
import { CamposLeitura } from "../../campos-leitura";
import { servicosDaTela } from "../../dados";

export default async function ContinuarServicoPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("operarMaquina");
  const [s] = await servicosDaTela(eu, { id: params.id });
  if (!s) notFound();
  const pausa = s.pausas.find((p) => !p.voltou_em);
  if (s.finalizado_em || !pausa) redirect("/servicos");
  const km = s.controle === "km";
  return (
    <>
      <Voltar href="/servicos">Serviço das máquinas</Voltar>
      <Titulo>Continuar {s.maquina}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={continuarServico.bind(null, s.id)} textoBotao="Continuar o serviço">
          <CamposLeitura
            titulo={km ? "KM na volta" : "Horímetro na volta"}
            rotulo={km ? "KM do painel" : "Horímetro"}
            dica={`Parou às ${horaDe(pausa.pausou_em)} com ${textoLeitura(pausa.leitura_pausa)}. Máquina parada não anda o horímetro: confira e continue.`}
            inicial={pausa.leitura_pausa}
          />
        </Assistente>
      </Cartao>
    </>
  );
}
