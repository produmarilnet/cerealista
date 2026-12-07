import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import type { MaquinaComLeitura } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { lancarUso } from "../../actions";
import { CamposUso } from "./campos-uso";

export default async function LancarUsoPage({ params }: { params: { id: string } }) {
  await exigirUsuario("lancarUsoMaquina");
  const [m] = await sql<MaquinaComLeitura[]>`select * from v_maquinas where id = ${params.id}`.catch(() => []);
  if (!m) notFound();
  const [setores, operadores] = await Promise.all([
    listarSetores(),
    sql<{ id: string; nome: string }[]>`select id, nome from colaboradores where ativo order by nome`,
  ]);
  // o operador da última vez vem marcado
  const [ultimo] = await sql<{ operador_id: string | null; operador_nome: string | null }[]>`
    select operador_id, operador_nome from maquina_usos where maquina_id = ${m.id} order by data desc, criado_em desc limit 1`;
  return (
    <>
      <Voltar href={`/maquinas/${m.id}`}>{m.nome}</Voltar>
      <Titulo>Lançar uso</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarUso.bind(null, m.id)} textoBotao="Lançar uso">
          <CamposUso maquina={m} setores={setores} operadores={operadores} hoje={hoje()} ultimo={ultimo ?? null} />
        </Assistente>
      </Cartao>
    </>
  );
}
