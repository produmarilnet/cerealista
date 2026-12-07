import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CATEGORIAS_DESPESA } from "@/lib/maquinas";
import type { Maquina } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Atalhos } from "@/components/atalhos";
import { Assistente, Passo } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { AreaTexto, Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { lancarDespesa } from "../../actions";

export default async function LancarDespesaPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarMaquinas");
  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${params.id}`.catch(() => []);
  if (!m) notFound();
  const dia = hoje();
  return (
    <>
      <Voltar href={`/maquinas/${m.id}`}>{m.nome}</Voltar>
      <Titulo>Lançar gasto</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarDespesa.bind(null, m.id)} textoBotao="Lançar gasto">
          <Passo titulo="Tipo do gasto" dica="Toque num tipo ou escreva outro.">
            <Atalhos campo="categoria" opcoes={CATEGORIAS_DESPESA} />
            <Rotulo texto="Tipo">
              <Campo name="categoria" autoComplete="off" required minLength={2} />
            </Rotulo>
          </Passo>
          <Passo titulo="Valor">
            <Rotulo texto="Valor (R$)">
              <Campo name="valor" inputMode="decimal" placeholder="0,00" autoComplete="off" required />
            </Rotulo>
          </Passo>
          <Passo titulo="Dia">
            <Rotulo texto="Dia do gasto">
              <Campo name="data" type="date" max={dia} defaultValue={dia} required />
            </Rotulo>
          </Passo>
          {m.controle !== "nenhum" && (
            <Passo titulo="Abastecimento" dica="Só no combustível: os litros e o relógio dão a média de consumo. Nos outros gastos, deixe em branco.">
              <Rotulo texto="Litros (opcional)">
                <Campo name="litros" inputMode="decimal" voz={false} autoComplete="off" />
              </Rotulo>
              <Rotulo texto={m.controle === "km" ? "Hodômetro na hora (opcional)" : "Horímetro na hora (opcional)"}>
                <Campo name="leitura" inputMode="decimal" voz={false} autoComplete="off" />
              </Rotulo>
            </Passo>
          )}
          <Passo titulo="Onde e o quê">
            <Rotulo texto="Fornecedor / oficina (opcional)">
              <Campo name="fornecedor" autoComplete="off" />
            </Rotulo>
            <Rotulo texto="Detalhe (opcional)">
              <AreaTexto name="descricao" rows={2} placeholder="Ex.: troca do filtro de ar" />
            </Rotulo>
          </Passo>
        </Assistente>
      </Cartao>
    </>
  );
}
