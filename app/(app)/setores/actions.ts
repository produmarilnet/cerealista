"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";

const esquema = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Escreva o nome do setor.")
    .max(60, "Nome grande demais.")
    .transform((v) => v.toUpperCase()),
});

/** Cria (id nulo) ou renomeia o setor. */
export async function salvarSetor(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarSetores");
  const lido = esquema.safeParse({ nome: dados.get("nome") ?? "" });
  if (!lido.success) return erroDeValidacao(lido.error);
  const { nome } = lido.data;
  try {
    if (id === null) {
      await sql`insert into setores (nome, criado_por) values (${nome}, ${eu.id})`;
    } else {
      const feitos = await sql`update setores set nome = ${nome} where id = ${id}`;
      if (feitos.count === 0) return { ok: false, erro: "Esse setor não existe mais." };
    }
  } catch {
    return { ok: false, erro: `Já existe um setor chamado ${nome}.` };
  }
  revalidatePath("/", "layout");
  redirect("/setores");
}

/** Desativa (sai das listas de escolha) ou reativa. Nunca apaga: o que foi lançado nele continua contando. */
export async function ativarSetor(id: string, ativo: boolean): Promise<void> {
  await exigirUsuario("gerenciarSetores");
  await sql`update setores set ativo = ${ativo} where id = ${id}`;
  revalidatePath("/", "layout");
}
