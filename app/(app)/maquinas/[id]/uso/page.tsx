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

export default async function LancarUsoPage({ params, searchParams }: { params: { id: string }; searchParams: { setor?: string } }) {
  await exigirUsuario("lancarUsoMaquina");
  const [m] = await sql<MaquinaComLeitura[]>`select * from v_maquinas where id = ${params.id}`.catch(() => []);
  if (!m) notFound();
  const [setores, operadores] = await Promise.all([
    listarSetores(),
    sql<{ id: string; nome: string }[]>`select id, nome from colaboradores where ativo order by nome`,
  ]);
  // veio da plantação: ela já vem marcada e o lançamento volta para lá
  const daPlantacao = setores.find((s) => s.id === searchParams.setor && s.ativo);
  // o operador da última vez vem marcado; na colheitadeira, o último preço da saca
  const [[ultimo], [preco]] = await Promise.all([
    sql<{ operador_id: string | null; operador_nome: string | null }[]>`
      select operador_id, operador_nome from maquina_usos where maquina_id = ${m.id} order by data desc, criado_em desc limit 1`,
    sql<{ preco_saca: number }[]>`
      select preco_saca from maquina_usos where preco_saca is not null order by data desc, criado_em desc limit 1`,
  ]);
  return (
    <>
      <Voltar href={daPlantacao ? `/setores/${daPlantacao.id}` : `/maquinas/${m.id}`}>{daPlantacao ? daPlantacao.nome : m.nome}</Voltar>
      <Titulo>{m.cobranca === "percentual" ? `Colheita · ${m.nome}` : `Lançar uso · ${m.nome}`}</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={lancarUso.bind(null, m.id)} textoBotao={m.cobranca === "percentual" ? "Lançar colheita" : "Lançar uso"}>
          <CamposUso
            maquina={m}
            setores={setores}
            operadores={operadores}
            hoje={hoje()}
            ultimo={ultimo ?? null}
            setorInicial={daPlantacao?.id ?? null}
            voltar={daPlantacao ? "plantacao" : "maquina"}
            ultimoPrecoSaca={preco?.preco_saca ?? null}
          />
        </Assistente>
      </Cartao>
    </>
  );
}
