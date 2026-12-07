import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import type { Colaborador } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Assistente, Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { Voltar } from "@/components/navegar";
import { AreaTexto, Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { lancarServico } from "../../actions";

/** O serviço fechado (empreita): soma no valor a receber e sai no mesmo acerto das diárias. */
export default async function ServicoPage({ params }: { params: { id: string } }) {
  await exigirUsuario("pagarColaboradores");
  const [c] = await sql<Colaborador[]>`select * from colaboradores where id = ${params.id}`.catch(() => []);
  if (!c) notFound();
  const dia = hoje();
  const setores = await listarSetores();
  return (
    <>
      <Voltar href={`/colaboradores/${c.id}`}>{c.nome}</Voltar>
      <Titulo>Serviço fechado</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarServico.bind(null, c.id)} textoBotao="Lançar serviço">
          <Passo titulo="Serviço" dica="O que foi combinado por preço fechado.">
            <Rotulo texto="O que foi feito">
              <AreaTexto name="descricao" rows={2} placeholder="Ex.: limpeza do silo 2" required minLength={3} />
            </Rotulo>
          </Passo>
          <Passo titulo="Valor">
            <Rotulo texto="Valor combinado (R$)">
              <Campo name="valor" inputMode="decimal" placeholder="0,00" autoComplete="off" required />
            </Rotulo>
          </Passo>
          <Passo titulo="Dia e setor">
            <Rotulo texto="Dia do serviço">
              <Campo name="data" type="date" max={dia} defaultValue={dia} required />
            </Rotulo>
            <EscolherUm
              name="setor_id"
              rotulo="Setor (opcional)"
              inicial={c.setor_id}
              opcoes={setores.filter((s) => s.ativo).map((s) => ({ valor: s.id, texto: s.nome }))}
            />
          </Passo>
        </Assistente>
      </Cartao>
    </>
  );
}
