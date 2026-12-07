import { notFound, redirect } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import type { Colaborador, DiaTrabalhado } from "@/lib/types";
import { dataLonga, hoje } from "@/lib/utils";
import { Assistente } from "@/components/assistente";
import { ConfirmarDiaria } from "@/components/confirmar-diaria";
import { Voltar, dataDaUrl } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { lancarDia } from "../../actions";
import { CamposDoDia } from "../../campos-dia";

/** Lançar (ou corrigir) um dia na ficha. Vem do toque no calendário com ?data=. */
export default async function LancarDiaPage({ params, searchParams }: { params: { id: string }; searchParams: { data?: string } }) {
  await exigirUsuario("lancarDiarias");
  const [c] = await sql<Colaborador[]>`select * from colaboradores where id = ${params.id}`.catch(() => []);
  if (!c) notFound();
  if (c.tipo === "clt") redirect(`/colaboradores/${c.id}`);

  const dia = hoje();
  const data = dataDaUrl(searchParams.data, dia);
  const [existente] = await sql<DiaTrabalhado[]>`
    select * from colaborador_dias where colaborador_id = ${c.id} and data = ${data}`;
  const setores = await listarSetores();

  return (
    <>
      <Voltar href={`/colaboradores/${c.id}?mes=${data.slice(0, 7)}`}>{c.nome}</Voltar>
      <Titulo>{existente ? "Corrigir o dia" : "Lançar dia"}</Titulo>
      {existente?.a_confirmar && (
        <Cartao className="mb-4 max-w-xl border-sky-200 bg-sky-50">
          <p className="mb-2 text-sm text-sky-900">
            {dataLonga(data)}: diária azul, veio da comida. Confirme com um toque ou corrija abaixo.
          </p>
          <ConfirmarDiaria diaId={existente.id} />
        </Cartao>
      )}
      <Cartao className="max-w-xl">
        <Assistente acao={lancarDia.bind(null, c.id)} textoBotao={existente ? "Salvar correção" : "Lançar dia"} comecarNaConferencia={!!existente}>
          <CamposDoDia
            data={data}
            hoje={dia}
            meia={existente?.meia}
            setorId={existente ? existente.setor_id : c.setor_id}
            descricao={existente?.descricao}
            setores={setores}
          />
        </Assistente>
      </Cartao>
    </>
  );
}
