"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { data, dinheiro, idOpcional, lerFormulario, numeroOpcional, opcional, opcionalMaiusculo } from "@/lib/campos";
import { ehCombustivel } from "@/lib/maquinas";
import { lerDinheiro } from "@/lib/utils";
import { COBRANCAS, type Maquina } from "@/lib/types";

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
  cobranca: z.enum(COBRANCAS, { errorMap: () => ({ message: "Escolha como a máquina é cobrada." }) }),
  valor_hora: dinheiro("Valor inválido."),
  percentual: numeroOpcional("Percentual inválido."),
  sacos_por_graneleiro: numeroOpcional("Sacos por graneleiro inválido."),
  setor_id: idOpcional,
  observacoes: opcional(1000),
});

export async function salvarMaquina(id: string | null, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("gerenciarMaquinas");
  const lido = lerFormulario(esquemaMaquina, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const m = lido.data;
  const colheita = m.cobranca === "percentual";
  if (colheita && (!m.percentual || m.percentual > 100)) return { ok: false, erro: "Informe o percentual da máquina (ex.: 18)." };
  const percentual = colheita ? m.percentual : null;
  const sacos = colheita && m.sacos_por_graneleiro ? m.sacos_por_graneleiro : null;
  const valor = colheita ? 0 : m.valor_hora;
  let salvo = id;
  try {
    if (salvo === null) {
      const [nova] = await sql<{ id: string }[]>`
        insert into maquinas
          (nome, tipo, marca, modelo, ano, placa, identificacao, controle, leitura_inicial, cobranca, valor_hora,
           percentual, sacos_por_graneleiro, setor_id, observacoes, criado_por)
        values
          (${m.nome}, ${m.tipo}, ${m.marca}, ${m.modelo}, ${m.ano}, ${m.placa}, ${m.identificacao}, ${m.controle},
           ${m.leitura_inicial}, ${m.cobranca}, ${valor}, ${percentual}, ${sacos}, ${m.setor_id}, ${m.observacoes}, ${eu.id})
        returning id`;
      salvo = nova.id;
    } else {
      const feitos = await sql`
        update maquinas set
          nome = ${m.nome}, tipo = ${m.tipo}, marca = ${m.marca}, modelo = ${m.modelo}, ano = ${m.ano},
          placa = ${m.placa}, identificacao = ${m.identificacao}, controle = ${m.controle},
          leitura_inicial = ${m.leitura_inicial}, cobranca = ${m.cobranca}, valor_hora = ${valor},
          percentual = ${percentual}, sacos_por_graneleiro = ${sacos}, setor_id = ${m.setor_id},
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
  valor_unidade: z.string().trim(), // hectare/tonelada: o valor do dia (vazio = o da ficha)
  graneleiros: numeroOpcional("Graneleiros inválido."),
  preco_saca: z.string().trim(),
  voltar: z.string().trim(), // de onde veio: a ficha da máquina ou a plantação
  descricao: opcional(500),
});

/**
 * O que a máquina trabalhou no dia, em que plantação e com quem. O custo vai
 * para a plantação conforme a cobrança da máquina:
 * - hora/km: pelo relógio (fim − começo) ou direto;
 * - hectare/tonelada: a quantidade × o valor do dia (o do caminhão muda com o destino);
 * - percentual (colheitadeira): sacos colhidos (ou graneleiros × sacos por
 *   graneleiro) × % × preço da saca.
 */
export async function lancarUso(maquinaId: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("lancarUsoMaquina");
  const lido = lerFormulario(esquemaUso, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const u = lido.data;
  if (!u.setor_id) return { ok: false, erro: "Escolha a plantação." };

  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${maquinaId}`.catch(() => []);
  if (!m) return { ok: false, erro: "Essa máquina não existe mais." };

  const temRelogio = m.controle !== "nenhum";
  let quantidade = u.quantidade;
  let valor = m.valor_hora;
  let leituraInicial: number | null = null;
  // hectare/tonelada/colheita: a marcação do fim é opcional e só faz o relógio andar
  const leituraFinal: number | null = temRelogio ? u.leitura_final : null;
  let graneleiros: number | null = null;
  let precoSaca: number | null = null;

  if (m.cobranca === "hora" || m.cobranca === "km") {
    if (temRelogio && u.leitura_final !== null) {
      if (u.leitura_inicial === null) return { ok: false, erro: "Informe a marcação do começo." };
      if (u.leitura_final < u.leitura_inicial) return { ok: false, erro: "A marcação do fim não pode ser menor que a do começo." };
      leituraInicial = u.leitura_inicial;
      quantidade = Math.round((u.leitura_final - u.leitura_inicial) * 10) / 10;
    }
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: m.cobranca === "km" ? "Informe quantos km rodou." : "Informe quantas horas trabalhou." };
    }
  } else if (m.cobranca === "hectare" || m.cobranca === "tonelada") {
    if (quantidade === null || quantidade <= 0) {
      return { ok: false, erro: m.cobranca === "hectare" ? "Informe quantos hectares." : "Informe quantas toneladas." };
    }
    if (u.valor_unidade) {
      const v = lerDinheiro(u.valor_unidade);
      if (!Number.isFinite(v) || v < 0) return { ok: false, erro: "Valor inválido." };
      valor = v;
    }
  } else {
    // colheitadeira
    if (u.graneleiros !== null && u.graneleiros > 0) {
      if (!m.sacos_por_graneleiro) return { ok: false, erro: "Essa colheitadeira não tem sacos por graneleiro no cadastro: lance os sacos." };
      graneleiros = u.graneleiros;
      quantidade = Math.round(u.graneleiros * m.sacos_por_graneleiro * 10) / 10;
    }
    if (quantidade === null || quantidade <= 0) return { ok: false, erro: "Informe quanto colheu." };
    precoSaca = u.preco_saca ? lerDinheiro(u.preco_saca) : NaN;
    if (!Number.isFinite(precoSaca) || precoSaca <= 0) return { ok: false, erro: "Informe o preço da saca." };
    valor = Math.round(precoSaca * (m.percentual ?? 0) * 100) / 10000; // preço × % = custo de cada saco colhido
  }

  // o nome do operador: o da ficha escolhida ou o que foi escrito
  let operador = u.operador_nome;
  if (u.operador_id) {
    const [c] = await sql<{ nome: string }[]>`select nome from colaboradores where id = ${u.operador_id}`;
    operador = c?.nome ?? operador;
  }
  await sql`
    insert into maquina_usos
      (maquina_id, data, setor_id, operador_id, operador_nome, leitura_inicial, leitura_final, quantidade, valor_hora,
       cobranca, graneleiros, sacos_por_graneleiro, percentual, preco_saca, descricao, criado_por)
    values
      (${m.id}, ${u.data}, ${u.setor_id}, ${u.operador_id}, ${operador}, ${leituraInicial}, ${leituraFinal},
       ${quantidade}, ${valor}, ${m.cobranca}, ${graneleiros}, ${graneleiros ? m.sacos_por_graneleiro : null},
       ${m.cobranca === "percentual" ? m.percentual : null}, ${precoSaca}, ${u.descricao}, ${eu.id})`;
  atualizarTelas();
  redirect(u.voltar === "plantacao" ? `/setores/${u.setor_id}` : `/maquinas/${m.id}?mes=${u.data.slice(0, 7)}`);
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
  insumo_id: idOpcional, // no combustível: qual diesel (S10, S500…) do estoque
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

  // COMBUSTÍVEL: sai do estoque do diesel (Insumos) com a máquina, pelo preço
  // médio das notas — o mesmo "Abastecer máquina" da ficha do insumo, que é só
  // conferência e não entra no custo da plantação.
  if (ehCombustivel(d.categoria)) {
    if (!d.litros || d.litros <= 0) return { ok: false, erro: "Informe quantos litros." };
    if (!d.insumo_id) return { ok: false, erro: "Escolha o combustível." };
    const [c] = await sql<{ id: string; preco_medio: number }[]>`
      select id, preco_medio from v_insumos where id = ${d.insumo_id} and categoria = 'combustivel'`;
    if (!c) return { ok: false, erro: "Esse combustível não existe mais em Insumos." };
    try {
      await sql`
        insert into insumo_movimentos (insumo_id, tipo, data, quantidade, valor_unitario, maquina_id, descricao, criado_por)
        values (${c.id}, 'saida', ${d.data}, ${d.litros}, ${c.preco_medio}, ${maquinaId}, ${d.descricao}, ${eu.id})`;
    } catch {
      return { ok: false, erro: "Essa máquina não existe mais." };
    }
    atualizarTelas();
    redirect(`/maquinas/${maquinaId}?mes=${d.data.slice(0, 7)}`);
  }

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
