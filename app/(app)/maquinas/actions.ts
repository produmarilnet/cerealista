"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { data, dinheiro, idOpcional, lerFormulario, numeroOpcional, opcional, opcionalMaiusculo } from "@/lib/campos";
import type { Maquina } from "@/lib/types";

function atualizarTelas() {
  revalidatePath("/", "layout");
}

// ── O cadastro ─────────────────────────────────────────────────────────────

const esquemaMaquina = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Dê um nome para a máquina.")
    .max(80)
    .transform((v) => v.toUpperCase()),
  tipo: opcionalMaiusculo(40),
  marca: opcionalMaiusculo(40),
  modelo: opcionalMaiusculo(60),
  ano: z
    .string()
    .trim()
    .transform((v) => (v ? Number(v) : null))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 1950 && v <= 2100), "Ano inválido."),
  placa: opcionalMaiusculo(10),
  identificacao: opcionalMaiusculo(60),
  controle: z.enum(["horimetro", "km", "nenhum"], { errorMap: () => ({ message: "Escolha como mede o trabalho." }) }),
  leitura_inicial: numeroOpcional("Marcação inválida.").transform((v) => v ?? 0),
  valor_hora: dinheiro("Valor da hora inválido."),
  setor_id: idOpcional,
  observacoes: opcional(1000),
});

export async function salvarMaquina(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarMaquinas");
  const lido = lerFormulario(esquemaMaquina, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const m = lido.data;
  let salvo = id;
  try {
    if (salvo === null) {
      const [nova] = await sql<{ id: string }[]>`
        insert into maquinas
          (nome, tipo, marca, modelo, ano, placa, identificacao, controle, leitura_inicial, valor_hora, setor_id, observacoes, criado_por)
        values
          (${m.nome}, ${m.tipo}, ${m.marca}, ${m.modelo}, ${m.ano}, ${m.placa}, ${m.identificacao}, ${m.controle},
           ${m.leitura_inicial}, ${m.valor_hora}, ${m.setor_id}, ${m.observacoes}, ${eu.id})
        returning id`;
      salvo = nova.id;
    } else {
      const feitos = await sql`
        update maquinas set
          nome = ${m.nome}, tipo = ${m.tipo}, marca = ${m.marca}, modelo = ${m.modelo}, ano = ${m.ano},
          placa = ${m.placa}, identificacao = ${m.identificacao}, controle = ${m.controle},
          leitura_inicial = ${m.leitura_inicial}, valor_hora = ${m.valor_hora}, setor_id = ${m.setor_id},
          observacoes = ${m.observacoes}, atualizado_em = now()
        where id = ${salvo}`;
      if (feitos.count === 0) return { ok: false, erro: "Essa máquina não existe mais." };
    }
  } catch (e) {
    if (String(e).includes("maquinas_nome_uq")) return { ok: false, erro: `Já existe uma máquina chamada ${m.nome}.` };
    throw e;
  }
  atualizarTelas();
  redirect(`/maquinas/${salvo}`);
}

/** Tira de uso (vendida, parada de vez) ou volta. Nunca apaga: o histórico fica. */
export async function ativarMaquina(id: string, ativo: boolean): Promise<void> {
  await exigirUsuario("gerenciarMaquinas");
  await sql`update maquinas set ativo = ${ativo}, atualizado_em = now() where id = ${id}`;
  atualizarTelas();
}

// ── O uso do dia ───────────────────────────────────────────────────────────

const esquemaUso = z.object({
  data: data("Informe o dia."),
  setor_id: idOpcional,
  operador_id: idOpcional,
  operador_nome: opcionalMaiusculo(80),
  leitura_inicial: numeroOpcional("Marcação inicial inválida."),
  leitura_final: numeroOpcional("Marcação final inválida."),
  quantidade: numeroOpcional("Quantidade inválida."),
  descricao: opcional(500),
});

/** O que a máquina trabalhou no dia: horas (ou km), setor e operador. O custo vai para o setor. */
export async function lancarUso(maquinaId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("lancarUsoMaquina");
  const lido = lerFormulario(esquemaUso, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const u = lido.data;
  if (!u.setor_id) return { ok: false, erro: "Escolha o setor." };

  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${maquinaId}`.catch(() => []);
  if (!m) return { ok: false, erro: "Essa máquina não existe mais." };

  let quantidade = u.quantidade;
  if (m.controle !== "nenhum" && u.leitura_final !== null) {
    if (u.leitura_inicial === null) return { ok: false, erro: "Informe a marcação do começo." };
    if (u.leitura_final < u.leitura_inicial) return { ok: false, erro: "A marcação do fim não pode ser menor que a do começo." };
    quantidade = Math.round((u.leitura_final - u.leitura_inicial) * 10) / 10;
  }
  if (quantidade === null || quantidade <= 0) {
    return { ok: false, erro: m.controle === "km" ? "Informe quantos km rodou." : "Informe quantas horas trabalhou." };
  }

  // o nome do operador: o da ficha escolhida ou o que foi escrito
  let operador = u.operador_nome;
  if (u.operador_id) {
    const [c] = await sql<{ nome: string }[]>`select nome from colaboradores where id = ${u.operador_id}`;
    operador = c?.nome ?? operador;
  }
  await sql`
    insert into maquina_usos
      (maquina_id, data, setor_id, operador_id, operador_nome, leitura_inicial, leitura_final, quantidade, valor_hora, descricao, criado_por)
    values
      (${m.id}, ${u.data}, ${u.setor_id}, ${u.operador_id}, ${operador},
       ${m.controle === "nenhum" ? null : u.leitura_inicial}, ${m.controle === "nenhum" ? null : u.leitura_final},
       ${quantidade}, ${m.valor_hora}, ${u.descricao}, ${eu.id})`;
  atualizarTelas();
  redirect(`/maquinas/${m.id}?mes=${u.data.slice(0, 7)}`);
}

export async function excluirUso(maquinaId: string, id: string): Promise<void> {
  await exigirUsuario("lancarUsoMaquina");
  await sql`delete from maquina_usos where id = ${id} and maquina_id = ${maquinaId}`;
  atualizarTelas();
}

// ── O que custou ───────────────────────────────────────────────────────────

const esquemaDespesa = z.object({
  categoria: z
    .string()
    .trim()
    .min(2, "Escolha ou escreva o tipo do gasto.")
    .max(40)
    .transform((v) => v.toUpperCase()),
  valor: dinheiro("Valor inválido."),
  data: data("Informe o dia do gasto."),
  litros: numeroOpcional("Litros inválidos."),
  leitura: numeroOpcional("Marcação inválida."),
  fornecedor: opcionalMaiusculo(80),
  descricao: opcional(500),
});

export async function lancarDespesa(maquinaId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarMaquinas");
  const lido = lerFormulario(esquemaDespesa, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const d = lido.data;
  if (d.valor <= 0) return { ok: false, erro: "Informe o valor do gasto." };
  try {
    await sql`
      insert into maquina_despesas (maquina_id, data, categoria, descricao, valor, fornecedor, litros, leitura, criado_por)
      values (${maquinaId}, ${d.data}, ${d.categoria}, ${d.descricao}, ${d.valor}, ${d.fornecedor}, ${d.litros}, ${d.leitura}, ${eu.id})`;
  } catch {
    return { ok: false, erro: "Essa máquina não existe mais." };
  }
  atualizarTelas();
  redirect(`/maquinas/${maquinaId}?mes=${d.data.slice(0, 7)}`);
}

export async function excluirDespesa(maquinaId: string, id: string): Promise<void> {
  await exigirUsuario("gerenciarMaquinas");
  await sql`delete from maquina_despesas where id = ${id} and maquina_id = ${maquinaId}`;
  atualizarTelas();
}
