import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { PessoaDaComida } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { BotaoAcao } from "@/components/formulario";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { arquivarPessoa, salvarPessoa } from "../../actions";
import { CamposPessoa } from "../../campos-pessoa";

export default async function PessoaPage({ params }: { params: { id: string } }) {
  await exigirUsuario("marcarAlimentacao");
  const [pessoa] = await sql<PessoaDaComida[]>`select * from alimentacao_pessoas where id = ${params.id}`.catch(() => []);
  if (!pessoa) notFound();
  const fichas = await sql<{ id: string; nome: string }[]>`
    select c.id, c.nome from colaboradores c
    where c.id = ${pessoa.colaborador_id}
       or (c.ativo and not exists (select 1 from alimentacao_pessoas p where p.colaborador_id = c.id))
    order by c.nome`;
  return (
    <>
      <Voltar href="/alimentacao">Presença e comida</Voltar>
      <Titulo
        acao={
          <BotaoAcao
            acao={arquivarPessoa.bind(null, pessoa.id, !pessoa.ativo)}
            variante="fantasma"
            confirmar={pessoa.ativo ? `Arquivar ${pessoa.nome}? Sai da lista do dia; o que já comeu continua na conta.` : undefined}
          >
            {pessoa.ativo ? "Arquivar" : "Trazer de volta para a lista"}
          </BotaoAcao>
        }
      >
        {pessoa.nome}
      </Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarPessoa.bind(null, pessoa.id)} textoBotao="Salvar" comecarNaConferencia>
          <CamposPessoa pessoa={pessoa} fichas={fichas} />
        </Assistente>
      </Cartao>
    </>
  );
}
