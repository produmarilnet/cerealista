"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { data, dinheiro, idOpcional, lerFormulario, numeroOpcional, opcional, opcionalMaiusculo } from "@/lib/campos";
import { CATEGORIAS_INSUMO, type InsumoComSaldo } from "@/lib/types";
import { lerDinheiro } from "@/lib/utils";

function atualizarTelas() {
  revalidatePath("/", "layout");
}

// ── O cadastro ─────────────────────────────────────────────────────────────

const esquemaInsumo = z.object({
  nome: z
    .string()
    .trim()
    .min(2, "Dê um nome para o insumo.")
    .max(80)
    .transform((v) => v.toUpperCase()),
  categoria: z.enum(CATEGORIAS_INSUMO, { errorMap: () => ({ message: "Escolha o tipo." }) }),
  unidade: z
    .string()
    .trim()
    .min(1, "Escolha a unidade.")
    .max(10)
    .transform((v) => v.toUpperCase()),
  observacoes: opcional(500),
});

export async function salvarInsumo(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarInsumos");
  const lido = lerFormulario(esquemaInsumo, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const i = lido.data;
  let salvo = id;
  try {
    if (salvo === null) {
      const [novo] = await sql<{ id: string }[]>`
        insert into insumos (nome, categoria, unidade, observacoes, criado_por)
        values (${i.nome}, ${i.categoria}, ${i.unidade}, ${i.observacoes}, ${eu.id}) returning id`;
      salvo = novo.id;
    } else {
      const feitos = await sql`
        update insumos set nome = ${i.nome}, categoria = ${i.categoria}, unidade = ${i.unidade}, observacoes = ${i.observacoes}
        where id = ${salvo}`;
      if (feitos.count === 0) return { ok: false, erro: "Esse insumo não existe mais." };
    }
  } catch (e) {
    if (String(e).includes("insumos_nome_uq")) return { ok: false, erro: `Já existe um insumo chamado ${i.nome}.` };
    throw e;
  }
  atualizarTelas();
  redirect(`/insumos/${salvo}`);
}

/** Tira da lista (acabou, não compra mais) ou volta. Nunca apaga: o que foi para as plantações continua. */
export async function ativarInsumo(id: string, ativo: boolean): Promise<void> {
  await exigirUsuario("gerenciarInsumos");
  await sql`update insumos set ativo = ${ativo} where id = ${id}`;
  atualizarTelas();
}

// ── A compra (entrada) ─────────────────────────────────────────────────────

const esquemaEntrada = z.object({
  data: data("Informe o dia da compra."),
  quantidade: numeroOpcional("Quantidade inválida."),
  valor_total: dinheiro("Valor inválido."),
  fornecedor: opcionalMaiusculo(80),
  descricao: opcional(500),
});

/** Comprou: entra no saldo com o preço pago (valor total ÷ quantidade). */
export async function lancarEntrada(insumoId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarInsumos");
  const lido = lerFormulario(esquemaEntrada, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const e = lido.data;
  if (!e.quantidade || e.quantidade <= 0) return { ok: false, erro: "Informe a quantidade que chegou." };
  const unitario = Math.round((e.valor_total / e.quantidade) * 10000) / 10000;
  try {
    await sql`
      insert into insumo_movimentos (insumo_id, tipo, data, quantidade, valor_unitario, fornecedor, descricao, criado_por)
      values (${insumoId}, 'entrada', ${e.data}, ${e.quantidade}, ${unitario}, ${e.fornecedor}, ${e.descricao}, ${eu.id})`;
  } catch {
    return { ok: false, erro: "Esse insumo não existe mais." };
  }
  atualizarTelas();
  redirect(`/insumos/${insumoId}`);
}

// ── O uso na plantação (saída) ─────────────────────────────────────────────

const esquemaSaida = z.object({
  insumo_id: idOpcional,
  setor_id: idOpcional,
  data: data("Informe o dia."),
  quantidade: numeroOpcional("Quantidade inválida."),
  maquina_id: idOpcional,
  valor_unitario: z.string().trim(),
  descricao: opcional(500),
});

/**
 * Foi para a plantação: sai do saldo e o custo (quantidade × preço médio das
 * compras de hoje) entra na plantação. Sem compra lançada, vale o preço
 * digitado (ou zero, e o custo fica para quando corrigirem).
 * Combustível é diferente: é abastecimento de máquina, só para conferência, e
 * não vai para plantação nenhuma (a hora da máquina já inclui o diesel).
 * `voltar`: "insumo" volta para a ficha do insumo; "plantacao", para a plantação.
 */
export async function lancarSaida(voltar: "insumo" | "plantacao", _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("lancarInsumo");
  const lido = lerFormulario(esquemaSaida, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const s = lido.data;
  if (!s.insumo_id) return { ok: false, erro: "Escolha o insumo." };
  if (!s.quantidade || s.quantidade <= 0) return { ok: false, erro: "Informe a quantidade." };

  const [insumo] = await sql<InsumoComSaldo[]>`select * from v_insumos where id = ${s.insumo_id}`;
  if (!insumo) return { ok: false, erro: "Esse insumo não existe mais." };
  // combustível é abastecimento de máquina, só para conferência: não vai para plantação nenhuma
  const diesel = insumo.categoria === "combustivel";
  if (diesel && !s.maquina_id) return { ok: false, erro: "Escolha a máquina que abasteceu." };
  if (!diesel && !s.setor_id) return { ok: false, erro: "Escolha a plantação." };
  let unitario = insumo.preco_medio;
  if (!unitario && s.valor_unitario) {
    const v = lerDinheiro(s.valor_unitario);
    if (!Number.isFinite(v) || v < 0) return { ok: false, erro: "Preço inválido." };
    unitario = v;
  }
  await sql`
    insert into insumo_movimentos (insumo_id, tipo, data, quantidade, valor_unitario, setor_id, maquina_id, descricao, criado_por)
    values (${insumo.id}, 'saida', ${s.data}, ${s.quantidade}, ${unitario}, ${diesel ? null : s.setor_id},
            ${diesel ? s.maquina_id : null}, ${s.descricao}, ${eu.id})`;
  atualizarTelas();
  redirect(voltar === "plantacao" && !diesel ? `/setores/${s.setor_id}` : `/insumos/${insumo.id}`);
}

/** Apaga uma compra ou um uso lançado errado. Compra só quem cuida do cadastro. */
export async function excluirMovimento(id: string): Promise<void> {
  await exigirUsuario("lancarInsumo");
  const [m] = await sql<{ tipo: string }[]>`select tipo from insumo_movimentos where id = ${id}`;
  if (!m) return;
  if (m.tipo === "entrada") await exigirUsuario("gerenciarInsumos");
  await sql`delete from insumo_movimentos where id = ${id}`;
  atualizarTelas();
}
