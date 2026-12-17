import { notFound, redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { textoLeitura, ultimaLeitura } from "@/lib/servicos";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { finalizarServico } from "../../actions";
import { CamposLeitura } from "../../campos-leitura";
import { servicosDaTela } from "../../dados";

export default async function FinalizarServicoPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("operarMaquina");
  const [s] = await servicosDaTela(eu, { id: params.id });
  if (!s) notFound();
  if (s.finalizado_em) redirect("/servicos");
  const pausa = s.pausas.find((p) => !p.voltou_em);
  const ultima = ultimaLeitura(s.leitura_inicial, s.pausas);
  const km = s.controle === "km";
  return (
    <>
      <Voltar href="/servicos">Serviço das máquinas</Voltar>
      <Titulo>Finalizar {s.maquina}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={finalizarServico.bind(null, s.id)} textoBotao="Finalizar">
          <CamposLeitura
            titulo={km ? "KM final" : "Horímetro final"}
            rotulo={km ? "KM do painel" : "Horímetro"}
            dica={
              pausa
                ? `Está pausada desde ${textoLeitura(pausa.leitura_pausa)}: se não andou mais, é esse o final.`
                : `Começou com ${textoLeitura(s.leitura_inicial)}; a última anotação foi ${textoLeitura(ultima)}.`
            }
            inicial={pausa ? pausa.leitura_pausa : null}
            extra="observacao"
          />
        </Assistente>
      </Cartao>
    </>
  );
}
