import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores, nomesDosSetores } from "@/lib/setores";
import type { Colaborador } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { FormLancarDia } from "./form-lancar-dia";

/**
 * "Lançar o dia": o encarregado marca de uma vez a turma que trabalhou num
 * setor. Quem já tinha a diária azul da comida naquele dia fica confirmado.
 */
export default async function LancarDiaDaTurmaPage() {
  await exigirUsuario("lancarDiarias");
  const [colaboradores, setores] = await Promise.all([
    sql<Colaborador[]>`select * from colaboradores where ativo and tipo <> 'clt' order by nome`,
    listarSetores(),
  ]);
  const nomeSetor = nomesDosSetores(setores);
  const opcoes = colaboradores.map((c) => ({
    valor: c.id,
    texto: c.apelido ? `${c.nome} (${c.apelido})` : c.nome,
    detalhe: [c.funcao, c.setor_id && nomeSetor.get(c.setor_id)].filter(Boolean).join(" · ") || undefined,
  }));

  return (
    <>
      <Voltar href="/colaboradores">Colaboradores</Voltar>
      <Titulo>Lançar o dia</Titulo>
      <p className="-mt-2 mb-4 text-sm text-stone-500">
        Marque quem trabalhou no mesmo setor. Para outro setor, lance de novo. Carteira assinada não aparece: o salário é do mês.
      </p>
      <Cartao className="max-w-xl">
        {opcoes.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhum diarista ou empreiteiro cadastrado ainda.</p>
        ) : (
          <FormLancarDia hoje={hoje()} setores={setores} opcoes={opcoes} />
        )}
      </Cartao>
    </>
  );
}
