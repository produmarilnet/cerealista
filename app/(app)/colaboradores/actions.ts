"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import {
  data,
  dinheiro,
  dinheiroPositivo,
  idOpcional,
  lerFormulario,
  opcional,
  opcionalMaiusculo,
} from "@/lib/campos";
import { contaAte } from "@/lib/acertos";
import { diariasDosUltimosDias } from "@/lib/comida-e-diaria";
import { TIPOS_COLABORADOR, type Colaborador } from "@/lib/types";
import { formatarData, hoje, limitesDoMes } from "@/lib/utils";

function atualizarTelas() {
  revalidatePath("/", "layout");
}

// ── A ficha ────────────────────────────────────────────────────────────────

const esquemaColaborador = z
  .object({
    nome: z
      .string()
      .trim()
      .min(3, "Informe o nome completo.")
      .max(120)
      .transform((v) => v.toUpperCase()),
    apelido: opcionalMaiusculo(60),
    tipo: z.enum(TIPOS_COLABORADOR, { errorMap: () => ({ message: "Escolha como ele é pago." }) }),
    funcao: opcionalMaiusculo(60),
    telefone: opcional(20),
    cpf: opcional(20),
    chave_pix: opcional(120),
    valor_diaria: dinheiro("Valor da diária inválido."),
    salario_mensal: dinheiro("Salário inválido."),
    setor_id: idOpcional,
    observacoes: opcional(1000),
    come: z.string().optional(),
  })
  .refine((c) => c.tipo !== "diarista" || c.valor_diaria > 0, { message: "Informe o valor da diária." })
  .refine((c) => c.tipo !== "clt" || c.salario_mensal > 0, { message: "Informe o salário do mês." });

/** Cadastra (id nulo) ou corrige a ficha do colaborador. */
export async function salvarColaborador(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarColaboradores");
  const lido = esquemaColaborador.safeParse({
    ...Object.fromEntries(
      ["nome", "apelido", "tipo", "funcao", "telefone", "cpf", "chave_pix", "valor_diaria", "salario_mensal", "setor_id", "observacoes"].map(
        (k) => [k, String(dados.get(k) ?? "")],
      ),
    ),
    come: String(dados.get("come") ?? ""),
  });
  if (!lido.success) return erroDeValidacao(lido.error);
  const c = lido.data;
  // CLT não ganha diária: o salário é do mês
  const salario = c.tipo === "clt" ? c.salario_mensal : 0;

  let salvo = id;
  try {
    if (salvo === null) {
      salvo = await sql.begin(async (tx) => {
        const [novo] = await tx<{ id: string }[]>`
          insert into colaboradores
            (nome, apelido, tipo, funcao, telefone, cpf, chave_pix, valor_diaria, salario_mensal, setor_id, observacoes, criado_por)
          values
            (${c.nome}, ${c.apelido}, ${c.tipo}, ${c.funcao}, ${c.telefone}, ${c.cpf}, ${c.chave_pix},
             ${c.valor_diaria}, ${salario}, ${c.setor_id}, ${c.observacoes}, ${eu.id})
          returning id`;
        if (c.come === "sim") {
          // Quem já estava na lista da comida com o mesmo nome (ou com o apelido) se liga à
          // ficha (e a comida dos últimos 7 dias vira diária azul); se não, entra na lista.
          const [pessoa] = await tx<{ id: string }[]>`
            update alimentacao_pessoas set colaborador_id = ${novo.id}, ativo = true
            where id = (
              select id from alimentacao_pessoas
              where colaborador_id is null
                and (upper(trim(nome)) = ${c.nome} or upper(trim(nome)) = ${c.apelido ?? c.nome})
              order by upper(trim(nome)) = ${c.nome} desc, ativo desc, criado_em limit 1
            )
            returning id`;
          if (pessoa) await diariasDosUltimosDias(tx, pessoa.id, hoje(), { id: eu.id, nome: eu.nome });
          else
            await tx`
              insert into alimentacao_pessoas (nome, colaborador_id, criado_por)
              values (${c.apelido ?? c.nome}, ${novo.id}, ${eu.id})`;
        }
        return novo.id;
      });
    } else {
      const feitos = await sql`
        update colaboradores set
          nome = ${c.nome}, apelido = ${c.apelido}, tipo = ${c.tipo}, funcao = ${c.funcao},
          telefone = ${c.telefone}, cpf = ${c.cpf}, chave_pix = ${c.chave_pix},
          valor_diaria = ${c.valor_diaria}, salario_mensal = ${salario}, setor_id = ${c.setor_id},
          observacoes = ${c.observacoes}, atualizado_em = now()
        where id = ${salvo}`;
      if (feitos.count === 0) return { ok: false, erro: "Esse colaborador não existe mais." };
    }
  } catch (e) {
    if (String(e).includes("colaboradores_nome_uq")) return { ok: false, erro: `Já existe um colaborador chamado ${c.nome}.` };
    throw e;
  }
  atualizarTelas();
  redirect(`/colaboradores/${salvo}`);
}

/** Desliga (ou traz de volta). Nunca apaga: o histórico de diárias e acertos fica. */
export async function ativarColaborador(id: string, ativo: boolean): Promise<void> {
  await exigirUsuario("gerenciarColaboradores");
  await sql.begin(async (tx) => {
    await tx`update colaboradores set ativo = ${ativo}, atualizado_em = now() where id = ${id}`;
    // quem sai também sai da lista da comida (e volta junto)
    await tx`update alimentacao_pessoas set ativo = ${ativo} where colaborador_id = ${id}`;
  });
  atualizarTelas();
}

// ── O dia trabalhado ───────────────────────────────────────────────────────

const esquemaDia = z.object({
  data: data("Informe o dia."),
  como: z.enum(["todo", "meia"], { errorMap: () => ({ message: "Escolha dia todo ou meia diária." }) }),
  setor_id: idOpcional,
  descricao: opcional(500),
});

type Quem = { id: string; nome: string };

/**
 * Lança (ou corrige) o dia de uma lista de colaboradores. O dia que já existe
 * é atualizado — é assim que a diária azul da comida é confirmada — menos o
 * que já foi acertado. Devolve quantos entraram e quem ficou de fora.
 */
async function gravarDias(
  ids: string[],
  d: z.infer<typeof esquemaDia>,
  eu: Quem,
): Promise<{ feitos: number; acertados: string[]; clt: string[] }> {
  const meia = d.como === "meia";
  return sql.begin(async (tx) => {
    const pessoas = await tx<(Pick<Colaborador, "id" | "nome" | "tipo" | "valor_diaria"> & { acertado: boolean })[]>`
      select c.id, c.nome, c.tipo, c.valor_diaria,
        exists (
          select 1 from colaborador_dias x where x.colaborador_id = c.id and x.data = ${d.data} and x.acerto_id is not null
        ) as acertado
      from colaboradores c where c.id in ${tx(ids)}`;
    const acertados = pessoas.filter((p) => p.acertado).map((p) => p.nome);
    const clt = pessoas.filter((p) => p.tipo === "clt").map((p) => p.nome);
    let feitos = 0;
    for (const p of pessoas) {
      if (p.acertado || p.tipo === "clt") continue;
      await tx`
        insert into colaborador_dias
          (colaborador_id, data, setor_id, descricao, meia, valor_diaria, registrado_por, criado_por)
        values (${p.id}, ${d.data}, ${d.setor_id}, ${d.descricao}, ${meia}, ${p.valor_diaria}, ${eu.nome}, ${eu.id})
        on conflict (colaborador_id, data) do update set
          setor_id = excluded.setor_id,
          descricao = coalesce(excluded.descricao, colaborador_dias.descricao),
          meia = excluded.meia,
          a_confirmar = false
        where colaborador_dias.acerto_id is null`;
      feitos++;
    }
    return { feitos, acertados, clt };
  });
}

/** O dia de um colaborador, pela ficha dele. */
export async function lancarDia(colaboradorId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("lancarDiarias");
  const lido = lerFormulario(esquemaDia, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const r = await gravarDias([colaboradorId], lido.data, eu);
  if (r.clt.length) return { ok: false, erro: "Carteira assinada não ganha diária: o salário é do mês." };
  if (r.acertados.length) return { ok: false, erro: `O dia ${formatarData(lido.data.data)} já foi acertado. Desfaça o acerto para mexer nele.` };
  if (r.feitos === 0) return { ok: false, erro: "Esse colaborador não existe mais." };
  atualizarTelas();
  redirect(`/colaboradores/${colaboradorId}?mes=${lido.data.data.slice(0, 7)}`);
}

/** "Lançar o dia": a turma inteira de uma vez, no mesmo setor. */
export async function lancarDiaDeVarios(_: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("lancarDiarias");
  const lido = lerFormulario(esquemaDia, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const ids = String(dados.get("ids") ?? "")
    .split(",")
    .filter((v) => z.string().uuid().safeParse(v).success);
  if (ids.length === 0) return { ok: false, erro: "Marque quem trabalhou." };
  const r = await gravarDias(ids, lido.data, eu);
  atualizarTelas();
  const partes = [`${r.feitos} ${r.feitos === 1 ? "diária lançada" : "diárias lançadas"} em ${formatarData(lido.data.data)}.`];
  if (r.acertados.length) partes.push(`Já acertado, ficou como estava: ${r.acertados.join(", ")}.`);
  return { ok: true, mensagem: partes.join(" ") };
}

/**
 * Confirma a diária azul que veio da comida: dia todo (verde), meia (amarelo)
 * ou "não trabalhou" (a diária sai; a comida continua marcada).
 */
export async function confirmarDiaria(diaId: string, escolha: "todo" | "meia" | "nao"): Promise<Resultado> {
  await exigirUsuario("lancarDiarias");
  const feitos =
    escolha === "nao"
      ? await sql`delete from colaborador_dias where id = ${diaId} and acerto_id is null`
      : await sql`
          update colaborador_dias set a_confirmar = false, meia = ${escolha === "meia"}
          where id = ${diaId} and acerto_id is null`;
  if (feitos.count === 0) return { ok: false, erro: "Essa diária já foi acertada ou não existe mais." };
  atualizarTelas();
  return { ok: true };
}

/** Apaga o dia lançado errado (o acertado não sai). */
export async function excluirDia(colaboradorId: string, diaId: string): Promise<void> {
  await exigirUsuario("lancarDiarias");
  await sql`delete from colaborador_dias where id = ${diaId} and colaborador_id = ${colaboradorId} and acerto_id is null`;
  atualizarTelas();
}

// ── Vale e serviço fechado ─────────────────────────────────────────────────

const esquemaVale = z.object({
  data: data("Informe o dia do vale."),
  valor: dinheiroPositivo("Informe o valor do vale."),
  observacao: opcional(300),
});

export async function lancarVale(colaboradorId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("pagarColaboradores");
  const lido = lerFormulario(esquemaVale, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const v = lido.data;
  try {
    await sql`
      insert into colaborador_vales (colaborador_id, data, valor, observacao, criado_por)
      values (${colaboradorId}, ${v.data}, ${v.valor}, ${v.observacao}, ${eu.id})`;
  } catch {
    return { ok: false, erro: "Esse colaborador não existe mais." };
  }
  atualizarTelas();
  redirect(`/colaboradores/${colaboradorId}`);
}

export async function excluirVale(colaboradorId: string, id: string): Promise<void> {
  await exigirUsuario("pagarColaboradores");
  await sql`delete from colaborador_vales where id = ${id} and colaborador_id = ${colaboradorId} and acerto_id is null`;
  atualizarTelas();
}

const esquemaServico = z.object({
  data: data("Informe o dia do serviço."),
  descricao: z.string().trim().min(3, "Escreva o serviço.").max(500),
  valor: dinheiroPositivo("Informe o valor combinado."),
  setor_id: idOpcional,
});

export async function lancarServico(colaboradorId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("pagarColaboradores");
  const lido = lerFormulario(esquemaServico, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const s = lido.data;
  try {
    await sql`
      insert into colaborador_servicos (colaborador_id, data, setor_id, descricao, valor, criado_por)
      values (${colaboradorId}, ${s.data}, ${s.setor_id}, ${s.descricao}, ${s.valor}, ${eu.id})`;
  } catch {
    return { ok: false, erro: "Esse colaborador não existe mais." };
  }
  atualizarTelas();
  redirect(`/colaboradores/${colaboradorId}`);
}

export async function excluirServico(colaboradorId: string, id: string): Promise<void> {
  await exigirUsuario("pagarColaboradores");
  await sql`delete from colaborador_servicos where id = ${id} and colaborador_id = ${colaboradorId} and acerto_id is null`;
  atualizarTelas();
}

// ── O acerto ───────────────────────────────────────────────────────────────

const esquemaAcerto = z.object({
  data: data("Informe o dia do pagamento."),
  ate: z.string().trim(),
  mes: z.string().trim(),
  observacao: opcional(500),
});

/**
 * Paga o colaborador: fecha as diárias confirmadas, os serviços e os vales até
 * a data (CLT: o salário do mês, com o que for daquele mês) e guarda a
 * fotografia da conta.
 */
export async function fazerAcerto(colaboradorId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("pagarColaboradores");
  const lido = lerFormulario(esquemaAcerto, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const a = lido.data;

  const [pessoa] = await sql<Colaborador[]>`select * from colaboradores where id = ${colaboradorId}`.catch(() => []);
  if (!pessoa) return { ok: false, erro: "Esse colaborador não existe mais." };

  let ate = a.ate;
  let mesReferencia: string | null = null;
  let salario = 0;
  if (pessoa.tipo === "clt") {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(a.mes)) return { ok: false, erro: "Escolha o mês do salário." };
    if (pessoa.salario_mensal <= 0) return { ok: false, erro: "Informe o salário do mês na ficha antes de pagar." };
    mesReferencia = `${a.mes}-01`;
    ate = limitesDoMes(a.mes).fim;
    salario = pessoa.salario_mensal;
    const [ja] = await sql<{ data: string }[]>`
      select data from colaborador_acertos where colaborador_id = ${colaboradorId} and mes_referencia = ${mesReferencia}`;
    if (ja) return { ok: false, erro: `Esse mês já foi pago em ${formatarData(ja.data)}. Desfaça aquele pagamento antes.` };
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(ate)) {
    return { ok: false, erro: "Informe até que dia vai a conta." };
  }

  const conta = await contaAte(colaboradorId, ate);
  const devido = conta.total_diarias + conta.total_servicos + salario;
  if (devido === 0 && conta.total_vales === 0) {
    return { ok: false, erro: "Não há diária, serviço nem vale em aberto até essa data." };
  }
  const pago = Math.round((devido - conta.total_vales) * 100) / 100;

  const acertoId = await sql.begin(async (tx) => {
    const [novo] = await tx<{ id: string }[]>`
      insert into colaborador_acertos
        (colaborador_id, data, ate, mes_referencia, total_diarias, qtd_diarias, total_servicos,
         total_salario, total_vales, valor_pago, observacao, criado_por)
      values
        (${colaboradorId}, ${a.data}, ${ate}, ${mesReferencia}, ${conta.total_diarias}, ${conta.qtd_diarias},
         ${conta.total_servicos}, ${salario}, ${conta.total_vales}, ${pago}, ${a.observacao}, ${eu.id})
      returning id`;
    await tx`update colaborador_dias set acerto_id = ${novo.id}
      where colaborador_id = ${colaboradorId} and acerto_id is null and not a_confirmar and data <= ${ate}`;
    await tx`update colaborador_servicos set acerto_id = ${novo.id}
      where colaborador_id = ${colaboradorId} and acerto_id is null and data <= ${ate}`;
    await tx`update colaborador_vales set acerto_id = ${novo.id}
      where colaborador_id = ${colaboradorId} and acerto_id is null and data <= ${ate}`;
    return novo.id;
  });
  atualizarTelas();
  redirect(`/colaboradores/${colaboradorId}/acertos/${acertoId}`);
}

/** Desfaz o acerto: as diárias, os serviços e os vales voltam a ficar em aberto. */
export async function desfazerAcerto(colaboradorId: string, id: string): Promise<void> {
  await exigirUsuario("pagarColaboradores");
  await sql`delete from colaborador_acertos where id = ${id} and colaborador_id = ${colaboradorId}`;
  atualizarTelas();
  redirect(`/colaboradores/${colaboradorId}`);
}
