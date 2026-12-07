"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { dinheiro, idOpcional, lerFormulario, opcional } from "@/lib/campos";
import { diariaDaComida, diariasDosUltimosDias, tirarDiariaDaComida } from "@/lib/comida-e-diaria";
import { hoje } from "@/lib/utils";

const ehData = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const ehId = (v: string | null) => v === null || z.string().uuid().safeParse(v).success;

function atualizarTelas() {
  revalidatePath("/", "layout");
}

/**
 * Marca (com o setor) ou desmarca a quentinha de uma pessoa num dia. Quem está
 * ligado a uma ficha ganha (ou perde) a diária azul junto — ver lib/comida-e-diaria.
 */
export async function marcarRefeicao(pessoaId: string, data: string, setorId: string | null, marcar: boolean): Promise<Resultado> {
  const eu = await exigirUsuario("marcarAlimentacao");
  if (!ehData(data) || !ehId(pessoaId) || !ehId(setorId)) return { ok: false, erro: "Dados inválidos." };
  if (marcar && !setorId) return { ok: false, erro: "Escolha o setor." };
  try {
    await sql.begin(async (tx) => {
      if (marcar) {
        const [{ valor_refeicao }] = await tx<{ valor_refeicao: number }[]>`select valor_refeicao from alimentacao_config where id = 1`;
        await tx`
          insert into alimentacao_refeicoes (pessoa_id, data, setor_id, valor, criado_por)
          values (${pessoaId}, ${data}, ${setorId}, ${valor_refeicao}, ${eu.id})
          on conflict (pessoa_id, data) do update set setor_id = excluded.setor_id`;
        await diariaDaComida(tx, pessoaId, data, setorId, eu);
      } else {
        await tx`delete from alimentacao_refeicoes where pessoa_id = ${pessoaId} and data = ${data}`;
        await tirarDiariaDaComida(tx, pessoaId, data);
      }
    });
  } catch {
    return { ok: false, erro: "Não deu para salvar a marcação." };
  }
  atualizarTelas();
  return { ok: true };
}

/** Marca de uma vez várias pessoas no mesmo setor (ou troca o setor de quem já está marcado). */
export async function marcarVarios(ids: string[], data: string, setorId: string): Promise<Resultado> {
  const eu = await exigirUsuario("marcarAlimentacao");
  if (!ehData(data) || !ids.every(ehId) || !ehId(setorId) || ids.length === 0) return { ok: false, erro: "Dados inválidos." };
  try {
    await sql.begin(async (tx) => {
      const [{ valor_refeicao }] = await tx<{ valor_refeicao: number }[]>`select valor_refeicao from alimentacao_config where id = 1`;
      for (const id of ids) {
        await tx`
          insert into alimentacao_refeicoes (pessoa_id, data, setor_id, valor, criado_por)
          values (${id}, ${data}, ${setorId}, ${valor_refeicao}, ${eu.id})
          on conflict (pessoa_id, data) do update set setor_id = excluded.setor_id`;
        await diariaDaComida(tx, id, data, setorId, eu);
      }
    });
  } catch {
    return { ok: false, erro: "Não deu para salvar as marcações." };
  }
  atualizarTelas();
  return { ok: true };
}

// ── Quem come ──────────────────────────────────────────────────────────────

const esquemaPessoa = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Escreva o nome.")
    .max(120)
    .transform((v) => v.toUpperCase()),
  observacao: opcional(200),
  colaborador_id: idOpcional,
});

/** Inclui (id nulo) ou corrige alguém da lista. Ligar à ficha traz a diária azul dos últimos 7 dias. */
export async function salvarPessoa(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("marcarAlimentacao");
  const lido = lerFormulario(esquemaPessoa, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const p = lido.data;
  let entraram = 0;
  try {
    entraram = await sql.begin(async (tx) => {
      let colaboradorId = p.colaborador_id;
      // pessoa nova com o mesmo nome de uma ficha ainda sem ninguém na comida: liga sozinha
      if (id === null && !colaboradorId) {
        const iguais = await tx<{ id: string }[]>`
          select c.id from colaboradores c
          where upper(trim(c.nome)) = ${p.nome} and c.ativo
            and not exists (select 1 from alimentacao_pessoas x where x.colaborador_id = c.id)`;
        if (iguais.length === 1) colaboradorId = iguais[0].id;
      }
      let pessoaId = id;
      let antes: string | null = null;
      if (pessoaId === null) {
        const [nova] = await tx<{ id: string }[]>`
          insert into alimentacao_pessoas (nome, observacao, colaborador_id, criado_por)
          values (${p.nome}, ${p.observacao}, ${colaboradorId}, ${eu.id}) returning id`;
        pessoaId = nova.id;
      } else {
        const [velha] = await tx<{ colaborador_id: string | null }[]>`
          select colaborador_id from alimentacao_pessoas where id = ${pessoaId}`;
        if (!velha) throw new Error("sumiu");
        antes = velha.colaborador_id;
        await tx`
          update alimentacao_pessoas set nome = ${p.nome}, observacao = ${p.observacao}, colaborador_id = ${colaboradorId}
          where id = ${pessoaId}`;
      }
      return colaboradorId && colaboradorId !== antes ? diariasDosUltimosDias(tx, pessoaId, hoje(), eu) : 0;
    });
  } catch (e) {
    if (String(e).includes("alimentacao_pessoas_colab_uq")) return { ok: false, erro: "Essa ficha já está ligada a outra pessoa da lista." };
    return { ok: false, erro: "Essa pessoa não existe mais." };
  }
  atualizarTelas();
  redirect(`/alimentacao${entraram ? `?ligou=${entraram}` : ""}`);
}

/** Arquiva (sai da lista do dia; o que comeu continua na conta) ou traz de volta. */
export async function arquivarPessoa(id: string, ativo: boolean): Promise<void> {
  await exigirUsuario("marcarAlimentacao");
  await sql`update alimentacao_pessoas set ativo = ${ativo} where id = ${id}`;
  atualizarTelas();
  redirect("/alimentacao");
}

/** Põe na lista, já ligados, os colaboradores da equipe que ainda não estão nela. */
export async function trazerColaboradores(): Promise<void> {
  const eu = await exigirUsuario("marcarAlimentacao");
  await sql`
    insert into alimentacao_pessoas (nome, colaborador_id, criado_por)
    select coalesce(c.apelido, c.nome), c.id, ${eu.id}
    from colaboradores c
    where c.ativo and not exists (select 1 from alimentacao_pessoas p where p.colaborador_id = c.id)`;
  atualizarTelas();
}

// ── O valor da quentinha ───────────────────────────────────────────────────

export async function salvarValorRefeicao(_: Resultado, dados: FormData): Promise<Resultado> {
  await exigirUsuario("valorRefeicao");
  const lido = lerFormulario(z.object({ valor: dinheiro("Valor inválido.") }), dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  if (lido.data.valor <= 0) return { ok: false, erro: "Informe o valor da quentinha." };
  await sql`update alimentacao_config set valor_refeicao = ${lido.data.valor}, atualizado_em = now() where id = 1`;
  atualizarTelas();
  redirect("/alimentacao");
}
