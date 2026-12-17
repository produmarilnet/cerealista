import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarPessoa } from "../../actions";
import { CamposPessoa } from "../../campos-pessoa";

export default async function NovaPessoaPage() {
  await exigirUsuario("marcarAlimentacao");
  const fichas = await sql<{ id: string; nome: string }[]>`
    select c.id, c.nome from colaboradores c
    where c.ativo and not exists (select 1 from alimentacao_pessoas p where p.colaborador_id = c.id)
    order by c.nome`;
  return (
    <>
      <Voltar href="/alimentacao">Presença e comida</Voltar>
      <Titulo>Pessoa na lista da comida</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarPessoa.bind(null, null)} textoBotao="Pôr na lista">
          <CamposPessoa fichas={fichas} />
        </Assistente>
      </Cartao>
    </>
  );
}
