import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Insumo } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Assistente, Passo } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { AreaTexto, Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { lancarEntrada } from "../../actions";

export default async function EntradaInsumoPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarInsumos");
  const [i] = await sql<Insumo[]>`select * from insumos where id = ${params.id}`.catch(() => []);
  if (!i) notFound();
  const dia = hoje();
  return (
    <>
      <Voltar href={`/insumos/${i.id}`}>{i.nome}</Voltar>
      <Titulo>Compra de {i.nome}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarEntrada.bind(null, i.id)} textoBotao="Lançar compra">
          <Passo titulo="Quanto chegou">
            <Rotulo texto={`Quantidade (${i.unidade})`}>
              <Campo name="quantidade" inputMode="decimal" voz={false} placeholder="Ex.: 5000" autoComplete="off" required />
            </Rotulo>
          </Passo>
          <Passo titulo="Quanto pagou" dica="O valor da nota. O sistema tira o preço de cada unidade.">
            <Rotulo texto="Valor total (R$)">
              <Campo name="valor_total" inputMode="decimal" placeholder="0,00" autoComplete="off" required />
            </Rotulo>
          </Passo>
          <Passo titulo="Dia e fornecedor">
            <Rotulo texto="Dia da compra">
              <Campo name="data" type="date" max={dia} defaultValue={dia} required />
            </Rotulo>
            <Rotulo texto="Fornecedor (opcional)">
              <Campo name="fornecedor" autoComplete="off" />
            </Rotulo>
            <Rotulo texto="Detalhe (opcional)">
              <AreaTexto name="descricao" rows={2} placeholder="Ex.: nota 1234" />
            </Rotulo>
          </Passo>
        </Assistente>
      </Cartao>
    </>
  );
}
