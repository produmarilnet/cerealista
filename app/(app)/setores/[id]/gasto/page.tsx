import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { hoje } from "@/lib/utils";
import { Atalhos } from "@/components/atalhos";
import { Assistente, Passo } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { AreaTexto, Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { lancarGasto } from "../../actions";

const TIPOS = ["ARRENDAMENTO", "ANÁLISE DE SOLO", "SERVIÇO DE TERCEIRO", "FRETE", "ÁGUA / ENERGIA", "OUTRO"] as const;

export default async function GastoPlantacaoPage({ params }: { params: { id: string } }) {
  await exigirUsuario("gerenciarSetores");
  const [p] = await sql<{ id: string; nome: string }[]>`select id, nome from setores where id = ${params.id}`.catch(() => []);
  if (!p) notFound();
  const dia = hoje();
  return (
    <>
      <Voltar href={`/setores/${p.id}`}>{p.nome}</Voltar>
      <Titulo>Outro gasto em {p.nome}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarGasto.bind(null, p.id)} textoBotao="Lançar gasto">
          <Passo titulo="Tipo do gasto" dica="O que não é insumo, máquina nem diária. Toque num tipo ou escreva outro.">
            <Atalhos campo="categoria" opcoes={TIPOS} />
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
          <Passo titulo="De quem e o quê">
            <Rotulo texto="Fornecedor (opcional)">
              <Campo name="fornecedor" autoComplete="off" />
            </Rotulo>
            <Rotulo texto="Detalhe (opcional)">
              <AreaTexto name="descricao" rows={2} />
            </Rotulo>
          </Passo>
        </Assistente>
      </Cartao>
    </>
  );
}
