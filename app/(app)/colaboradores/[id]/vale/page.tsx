import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { hoje } from "@/lib/utils";
import { Assistente, Passo } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { AreaTexto, Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { lancarVale } from "../../actions";

/** O vale (adiantamento): sai do saldo no próximo acerto. */
export default async function ValePage({ params }: { params: { id: string } }) {
  await exigirUsuario("pagarColaboradores");
  const [c] = await sql<{ id: string; nome: string }[]>`select id, nome from colaboradores where id = ${params.id}`.catch(() => []);
  if (!c) notFound();
  const dia = hoje();
  return (
    <>
      <Voltar href={`/colaboradores/${c.id}`}>{c.nome}</Voltar>
      <Titulo>Lançar vale</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarVale.bind(null, c.id)} textoBotao="Lançar vale">
          <Passo titulo="Valor" dica="O dinheiro adiantado. É descontado no próximo acerto.">
            <Rotulo texto="Valor do vale (R$)">
              <Campo name="valor" inputMode="decimal" placeholder="0,00" autoComplete="off" required />
            </Rotulo>
          </Passo>
          <Passo titulo="Dia">
            <Rotulo texto="Dia do vale">
              <Campo name="data" type="date" max={dia} defaultValue={dia} required />
            </Rotulo>
          </Passo>
          <Passo titulo="Observação">
            <Rotulo texto="Observação (opcional)">
              <AreaTexto name="observacao" rows={2} placeholder="Ex.: pediu para a feira" />
            </Rotulo>
          </Passo>
        </Assistente>
      </Cartao>
    </>
  );
}
