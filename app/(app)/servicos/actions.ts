"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { idOpcional, lerFormulario, numeroOpcional, opcional, opcionalMaiusculo } from "@/lib/campos";
import { horasTrabalhadas, textoLeitura, ultimaLeitura } from "@/lib/servicos";
import type { Maquina, PausaServico, ServicoMaquina, Usuario } from "@/lib/types";
import { hoje } from "@/lib/utils";

// O serviço da máquina com horímetro, como no PRODUMAR: INICIAR (horímetro de
// partida) → PAUSAR / CONTINUAR quantas vezes precisar → FINALIZAR (horímetro
// final). Ao finalizar, as horas viram um uso da máquina na plantação.

function atualizarTelas() {
  revalidatePath("/", "layout");
}

/** O serviço aberto, se este usuário pode mexer nele (o operador, só no que ele abriu). */
async function servicoAberto(id: string, eu: Usuario) {
  const [s] = await sql<ServicoMaquina[]>`
    select * from maquina_servicos where id = ${id} and finalizado_em is null`.catch(() => []);
  if (!s) return { erro: "Esse serviço já foi finalizado ou não existe mais." } as const;
  if (eu.papel === "operador" && s.usuario_id !== eu.id) return { erro: "Esse serviço é de outro operador." } as const;
  const pausas = await sql<PausaServico[]>`
    select * from maquina_servico_pausas where servico_id = ${s.id} order by numero`;
  return { servico: s, pausas } as const;
}

const leitura = numeroOpcional("Horímetro inválido.");

// ── INICIAR ────────────────────────────────────────────────────────────────

const esquemaInicio = z.object({
  maquina_id: idOpcional,
  setor_id: idOpcional,
  operador_id: idOpcional,
  operador_nome: opcionalMaiusculo(80),
  descricao: opcional(500),
  leitura_inicial: leitura,
});

export async function iniciarServico(_: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("operarMaquina");
  const lido = lerFormulario(esquemaInicio, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const s = lido.data;
  if (!s.maquina_id) return { ok: false, erro: "Escolha a máquina." };
  if (!s.setor_id) return { ok: false, erro: "Escolha a plantação." };
  if (s.leitura_inicial === null) return { ok: false, erro: "Anote o horímetro da máquina." };

  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${s.maquina_id} and ativo`;
  if (!m) return { ok: false, erro: "Essa máquina não está mais na lista." };
  if (m.controle === "nenhum" || (m.cobranca !== "hora" && m.cobranca !== "km")) {
    return { ok: false, erro: "Essa máquina não é cobrada por hora: lance o uso dela pela ficha da máquina." };
  }

  // o operador é quem está no celular; o encarregado diz quem é
  let operadorId = eu.papel === "operador" ? null : s.operador_id;
  let operador = eu.papel === "operador" ? eu.nome.toUpperCase() : s.operador_nome;
  if (operadorId) {
    const [c] = await sql<{ nome: string }[]>`select nome from colaboradores where id = ${operadorId}`;
    if (c) operador = c.nome;
    else operadorId = null;
  }

  let novo: string;
  try {
    const [linha] = await sql<{ id: string }[]>`
      insert into maquina_servicos
        (maquina_id, setor_id, operador_id, operador_nome, usuario_id, data, descricao, leitura_inicial)
      values
        (${m.id}, ${s.setor_id}, ${operadorId}, ${operador}, ${eu.id}, ${hoje()}, ${s.descricao}, ${s.leitura_inicial})
      returning id`;
    novo = linha.id;
  } catch (e) {
    if (String(e).includes("maquina_servicos_aberto_uq")) {
      return { ok: false, erro: `${m.nome} já está em serviço. Finalize o serviço aberto antes de começar outro.` };
    }
    throw e;
  }
  atualizarTelas();
  redirect(`/servicos#s-${novo}`);
}

// ── PAUSAR ─────────────────────────────────────────────────────────────────

const esquemaPausa = z.object({ leitura: leitura, motivo: opcionalMaiusculo(200) });

export async function pausarServico(id: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("operarMaquina");
  const lido = lerFormulario(esquemaPausa, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const { leitura: lida, motivo } = lido.data;
  if (lida === null) return { ok: false, erro: "Anote o horímetro de agora." };

  const aberto = await servicoAberto(id, eu);
  if ("erro" in aberto) return { ok: false, erro: aberto.erro };
  const { servico, pausas } = aberto;
  if (pausas.some((p) => !p.voltou_em)) return { ok: false, erro: "Esse serviço já está pausado." };
  const ultima = ultimaLeitura(servico.leitura_inicial, pausas);
  if (lida < ultima) {
    return { ok: false, erro: `O horímetro (${textoLeitura(lida)}) não pode ser menor que o último anotado neste serviço (${textoLeitura(ultima)}).` };
  }
  try {
    await sql`
      insert into maquina_servico_pausas (servico_id, numero, leitura_pausa, motivo)
      values (${servico.id}, ${pausas.length + 1}, ${lida}, ${motivo})`;
  } catch (e) {
    if (String(e).includes("maquina_servico_pausas")) return { ok: false, erro: "Esse serviço já está pausado." };
    throw e;
  }
  atualizarTelas();
  redirect(`/servicos#s-${servico.id}`);
}

// ── CONTINUAR ──────────────────────────────────────────────────────────────

const esquemaVolta = z.object({ leitura: leitura });

export async function continuarServico(id: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("operarMaquina");
  const lido = lerFormulario(esquemaVolta, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const lida = lido.data.leitura;
  if (lida === null) return { ok: false, erro: "Anote o horímetro de agora." };

  const aberto = await servicoAberto(id, eu);
  if ("erro" in aberto) return { ok: false, erro: aberto.erro };
  const pausa = aberto.pausas.find((p) => !p.voltou_em);
  if (!pausa) return { ok: false, erro: "Esse serviço não está pausado." };
  if (lida < pausa.leitura_pausa) {
    return { ok: false, erro: `O horímetro da volta (${textoLeitura(lida)}) não pode ser menor que o da pausa (${textoLeitura(pausa.leitura_pausa)}).` };
  }
  await sql`update maquina_servico_pausas set voltou_em = now(), leitura_volta = ${lida} where id = ${pausa.id}`;
  atualizarTelas();
  redirect(`/servicos#s-${aberto.servico.id}`);
}

// ── FINALIZAR ──────────────────────────────────────────────────────────────

const esquemaFim = z.object({ leitura: leitura, observacao: opcional(500) });

/**
 * Fim do dia: o horímetro final fecha o serviço (e a pausa que estiver
 * aberta) e as horas trabalhadas entram como uso da máquina na plantação,
 * pelo valor da hora da ficha.
 */
export async function finalizarServico(id: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("operarMaquina");
  const lido = lerFormulario(esquemaFim, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const { leitura: final, observacao } = lido.data;
  if (final === null) return { ok: false, erro: "Anote o horímetro final." };

  const aberto = await servicoAberto(id, eu);
  if ("erro" in aberto) return { ok: false, erro: aberto.erro };
  const { servico, pausas } = aberto;
  const ultima = ultimaLeitura(servico.leitura_inicial, pausas);
  if (final < ultima) {
    return {
      ok: false,
      erro: `O horímetro final (${textoLeitura(final)}) não pode ser menor que o último anotado neste serviço (${textoLeitura(ultima)}). Se algo foi anotado errado, peça ao escritório para corrigir.`,
    };
  }
  const horas = horasTrabalhadas(servico.leitura_inicial, final, pausas);
  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${servico.maquina_id}`;
  const cobranca = m?.cobranca === "km" ? "km" : "hora";
  const valor = m && (m.cobranca === "hora" || m.cobranca === "km") ? m.valor_hora : 0;
  const descricao = [servico.descricao, pausas.length > 0 && `${pausas.length} ${pausas.length === 1 ? "pausa" : "pausas"}`, observacao]
    .filter(Boolean)
    .join(" · ");

  await sql.begin(async (tx) => {
    // terminou pausado: a pausa fecha junto, no horímetro final
    await tx`
      update maquina_servico_pausas set voltou_em = now(), leitura_volta = ${final}
      where servico_id = ${servico.id} and voltou_em is null`;
    const [uso] = await tx<{ id: string }[]>`
      insert into maquina_usos
        (maquina_id, data, setor_id, operador_id, operador_nome, leitura_inicial, leitura_final, quantidade,
         valor_hora, cobranca, descricao, criado_por)
      values
        (${servico.maquina_id}, ${servico.data}, ${servico.setor_id}, ${servico.operador_id}, ${servico.operador_nome},
         ${servico.leitura_inicial}, ${final}, ${horas}, ${valor}, ${cobranca}, ${descricao || null}, ${eu.id})
      returning id`;
    await tx`
      update maquina_servicos set
        leitura_final = ${final}, finalizado_em = now(), observacao_final = ${observacao}, horas = ${horas}, uso_id = ${uso.id}
      where id = ${servico.id}`;
  });
  atualizarTelas();
  redirect(`/servicos?terminou=${servico.id}`);
}

// ── CANCELAR (aberto por engano) ───────────────────────────────────────────

/** Apaga um serviço aberto por engano. Só o escritório e o encarregado; nada vai para a plantação. */
export async function cancelarServico(id: string): Promise<void> {
  const eu = await exigirUsuario("operarMaquina");
  if (!pode(eu.papel, "lancarUsoMaquina")) return;
  await sql`delete from maquina_servicos where id = ${id} and finalizado_em is null`;
  atualizarTelas();
}
