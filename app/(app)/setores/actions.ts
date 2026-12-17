"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { data, dinheiro, lerFormulario, numeroOpcional, opcional, opcionalMaiusculo } from "@/lib/campos";

const esquema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Escreva o nome da plantação.")
    .max(80, "Nome grande demais.")
    .transform((v) => v.toUpperCase()),
  cultura: opcionalMaiusculo(40),
  area_ha: numeroOpcional("Área inválida."),
  safra: opcional(20),
  data_plantio: z.union([z.literal(""), data("Dia do plantio inválido.")]).transform((v) => v || null),
  observacoes: opcional(1000),
});

/** Cria (id nulo) ou corrige a plantação. */
export async function salvarSetor(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarSetores");
  const lido = lerFormulario(esquema, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const s = lido.data;
  const area = s.area_ha && s.area_ha > 0 ? s.area_ha : null;
  let salvo = id;
  try {
    if (salvo === null) {
      const [nova] = await sql<{ id: string }[]>`
        insert into setores (nome, cultura, area_ha, safra, data_plantio, observacoes, criado_por)
        values (${s.nome}, ${s.cultura}, ${area}, ${s.safra}, ${s.data_plantio}, ${s.observacoes}, ${eu.id})
        returning id`;
      salvo = nova.id;
    } else {
      const feitos = await sql`
        update setores set nome = ${s.nome}, cultura = ${s.cultura}, area_ha = ${area}, safra = ${s.safra},
          data_plantio = ${s.data_plantio}, observacoes = ${s.observacoes}
        where id = ${salvo}`;
      if (feitos.count === 0) return { ok: false, erro: "Essa plantação não existe mais." };
    }
  } catch {
    return { ok: false, erro: `Já existe uma plantação chamada ${s.nome}.` };
  }
  revalidatePath("/", "layout");
  redirect(`/setores/${salvo}`);
}

/** Encerra (sai das listas de escolha) ou reabre. Nunca apaga: o que foi lançado nela continua contando. */
export async function ativarSetor(id: string, ativo: boolean): Promise<void> {
  await exigirUsuario("gerenciarSetores");
  await sql`update setores set ativo = ${ativo} where id = ${id}`;
  revalidatePath("/", "layout");
}

// ── Outros gastos da plantação ─────────────────────────────────────────────

const esquemaGasto = z.object({
  categoria: z
    .string()
    .trim()
    .min(2, "Escolha ou escreva o tipo do gasto.")
    .max(40)
    .transform((v) => v.toUpperCase()),
  valor: dinheiro("Valor inválido."),
  data: data("Informe o dia do gasto."),
  fornecedor: opcionalMaiusculo(80),
  descricao: opcional(500),
});

export async function lancarGasto(setorId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarSetores");
  const lido = lerFormulario(esquemaGasto, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const g = lido.data;
  if (g.valor <= 0) return { ok: false, erro: "Informe o valor do gasto." };
  try {
    await sql`
      insert into setor_gastos (setor_id, data, categoria, descricao, valor, fornecedor, criado_por)
      values (${setorId}, ${g.data}, ${g.categoria}, ${g.descricao}, ${g.valor}, ${g.fornecedor}, ${eu.id})`;
  } catch {
    return { ok: false, erro: "Essa plantação não existe mais." };
  }
  revalidatePath("/", "layout");
  redirect(`/setores/${setorId}`);
}

export async function excluirGasto(setorId: string, id: string): Promise<void> {
  await exigirUsuario("gerenciarSetores");
  await sql`delete from setor_gastos where id = ${id} and setor_id = ${setorId}`;
  revalidatePath("/", "layout");
}
