import { notFound, redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { textoLeitura, ultimaLeitura } from "@/lib/servicos";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { pausarServico } from "../../actions";
import { CamposLeitura } from "../../campos-leitura";
import { servicosDaTela } from "../../dados";

export default async function PausarServicoPage({ params }: { params: { id: string } }) {
  const eu = await exigirUsuario("operarMaquina");
  const [s] = await servicosDaTela(eu, { id: params.id });
  if (!s) notFound();
  if (s.finalizado_em || s.pausas.some((p) => !p.voltou_em)) redirect("/servicos");
  const ultima = ultimaLeitura(s.leitura_inicial, s.pausas);
  const km = s.controle === "km";
  return (
    <>
      <Voltar href="/servicos">Serviço das máquinas</Voltar>
      <Titulo>Pausar {s.maquina}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={pausarServico.bind(null, s.id)} textoBotao="Pausar">
          <CamposLeitura
            titulo={km ? "KM agora" : "Horímetro agora"}
            rotulo={km ? "KM do painel" : "Horímetro"}
            dica={`A última anotação foi ${textoLeitura(ultima)}.`}
            extra="motivo"
          />
        </Assistente>
      </Cartao>
    </>
  );
}
