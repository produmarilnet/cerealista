"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sql } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { erroDeValidacao, type Resultado } from "@/lib/resultado";
import { data, idOpcional, lerFormulario, numeroOpcional, opcional, opcionalMaiusculo } from "@/lib/campos";
import { horasTrabalhadas, textoLeitura, ultimaLeitura } from "@/lib/servicos";
import type { Maquina, PausaServico, ServicoMaquina, Usuario } from "@/lib/types";
import { hoje } from "@/lib/utils";
import { ordensEsperando } from "./dados";

// O serviço da máquina com horímetro, como no PRODUMAR: INICIAR (horímetro de
// partida) → PAUSAR / CONTINUAR quantas vezes precisar → FINALIZAR (horímetro
// final). Ao finalizar, as horas viram um uso da máquina na plantação.
// Antes disso o encarregado pode DIRECIONAR: a ordem diz a máquina, o
// colaborador e a plantação, e o operador inicia só com o horímetro.

function atualizarTelas() {
  revalidatePath("/", "layout");
}

/** O serviço aberto, se este usuário pode mexer nele (o operador, só no que ele abriu ou no da ficha dele). */
async function servicoAberto(id: string, eu: Usuario) {
  const [s] = await sql<ServicoMaquina[]>`
    select * from maquina_servicos where id = ${id} and finalizado_em is null`.catch(() => []);
  if (!s) return { erro: "Esse serviço já foi finalizado ou não existe mais." } as const;
  const meu = s.usuario_id === eu.id || (!!eu.colaborador_id && s.operador_id === eu.colaborador_id);
  if (eu.papel === "operador" && !meu) return { erro: "Esse serviço é de outro operador." } as const;
  const pausas = await sql<PausaServico[]>`
    select * from maquina_servico_pausas where servico_id = ${s.id} order by numero`;
  return { servico: s, pausas } as const;
}

const leitura = numeroOpcional("Horímetro inválido.");

const SO_POR_HORA = "Essa máquina não é cobrada por hora: lance o uso dela pela ficha da máquina.";

/** Só máquina com relógio e cobrada por hora (ou km) tem o serviço com horímetro. */
function temServico(m: Maquina): boolean {
  return m.controle !== "nenhum" && (m.cobranca === "hora" || m.cobranca === "km");
}

// ── DIRECIONAR (a ordem) ───────────────────────────────────────────────────

const esquemaOrdem = z.object({
  maquina_id: idOpcional,
  colaborador_id: idOpcional,
  setor_id: idOpcional,
  data: data("Escolha o dia do serviço."),
  descricao: opcional(500),
});

/** Manda uma máquina e um colaborador para uma plantação; a ordem fica esperando o operador iniciar. */
export async function direcionarMaquina(_: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("direcionarMaquina");
  const lido = lerFormulario(esquemaOrdem, dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const o = lido.data;
  if (!o.maquina_id) return { ok: false, erro: "Escolha a máquina." };
  if (!o.colaborador_id) return { ok: false, erro: "Escolha o colaborador." };
  if (!o.setor_id) return { ok: false, erro: "Escolha a plantação." };
  if (o.data < hoje()) return { ok: false, erro: "Esse dia já passou: escolha hoje ou um dia à frente." };

  const [[m], [c], [t], [igual]] = await Promise.all([
    sql<Maquina[]>`select * from maquinas where id = ${o.maquina_id} and ativo`,
    sql<{ nome: string }[]>`select nome from colaboradores where id = ${o.colaborador_id} and ativo`,
    sql<{ nome: string }[]>`select nome from setores where id = ${o.setor_id} and ativo`,
    // toque repetido: a mesma ordem já está esperando
    sql`
      select 1 from maquina_ordens
      where servico_id is null and maquina_id = ${o.maquina_id} and colaborador_id = ${o.colaborador_id}
        and setor_id = ${o.setor_id} and data = ${o.data}`,
  ]);
  if (!m) return { ok: false, erro: "Essa máquina não está mais na lista." };
  if (!temServico(m)) return { ok: false, erro: SO_POR_HORA };
  if (!c) return { ok: false, erro: "Esse colaborador não está mais na equipe." };
  if (!t) return { ok: false, erro: "Essa plantação não está mais na lista." };
  if (igual) return { ok: false, erro: `${c.nome} já tem essa ordem esperando: ${m.nome} em ${t.nome}.` };

  await sql`
    insert into maquina_ordens (maquina_id, colaborador_id, setor_id, data, descricao, criado_por)
    values (${o.maquina_id}, ${o.colaborador_id}, ${o.setor_id}, ${o.data}, ${o.descricao}, ${eu.id})`;
  atualizarTelas();
  redirect("/servicos?direcionou=1");
}

/** Tira uma ordem que ainda não começou. */
export async function cancelarOrdem(id: string): Promise<void> {
  await exigirUsuario("direcionarMaquina");
  await sql`delete from maquina_ordens where id = ${id} and servico_id is null`;
  atualizarTelas();
}

// ── INICIAR ────────────────────────────────────────────────────────────────

/** Inicia a ordem: a máquina, a plantação e o que fazer já vêm dela; só falta o horímetro. */
export async function iniciarOrdem(id: string, _: Resultado, dados: FormData): Promise<Resultado> {
  const eu = await exigirUsuario("operarMaquina");
  const lido = lerFormulario(z.object({ leitura }), dados);
  if (!lido.success) return erroDeValidacao(lido.error);
  const inicial = lido.data.leitura;
  if (inicial === null) return { ok: false, erro: "Anote o horímetro da máquina." };

  const sumiu = { ok: false, erro: "Essa ordem já foi iniciada ou foi cancelada." };
  const [ordem] = await ordensEsperando(eu, id);
  if (!ordem) return sumiu;
  const [m] = await sql<Maquina[]>`select * from maquinas where id = ${ordem.maquina_id} and ativo`;
  if (!m) return { ok: false, erro: "Essa máquina não está mais na lista." };
  if (!temServico(m)) return { ok: false, erro: SO_POR_HORA };

  let novo: string | null;
  try {
    novo = await sql.begin(async (tx) => {
      // segura a ordem: dois toques (ou o encarregado apagando na mesma hora) não abrem dois serviços
      const [presa] = await tx`select id from maquina_ordens where id = ${ordem.id} and servico_id is null for update`;
      if (!presa) return null;
      const [linha] = await tx<{ id: string }[]>`
        insert into maquina_servicos
          (maquina_id, setor_id, operador_id, operador_nome, usuario_id, data, descricao, leitura_inicial)
        select o.maquina_id, o.setor_id, o.colaborador_id, c.nome, ${eu.id}, ${hoje()}, o.descricao, ${inicial}
        from maquina_ordens o join colaboradores c on c.id = o.colaborador_id
        where o.id = ${ordem.id}
        returning id`;
      await tx`update maquina_ordens set servico_id = ${linha.id} where id = ${ordem.id}`;
      return linha.id;
    });
  } catch (e) {
    if (String(e).includes("maquina_servicos_aberto_uq")) {
      return { ok: false, erro: `${m.nome} está em outro serviço. Ele precisa ser finalizado antes de começar este.` };
    }
    throw e;
  }
  if (!novo) return sumiu;
  atualizarTelas();
  redirect(`/servicos#s-${novo}`);
}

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
  if (!temServico(m)) return { ok: false, erro: SO_POR_HORA };

  // o operador é quem está no celular; o encarregado diz quem é
  let operadorId = eu.papel === "operador" ? eu.colaborador_id : s.operador_id;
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
    // começou por aqui o que já estava numa ordem: ela não fica esperando à toa
    await sql`
      update maquina_ordens set servico_id = ${novo}
      where id = (
        select id from maquina_ordens
        where servico_id is null and maquina_id = ${m.id} and setor_id = ${s.setor_id}
          and colaborador_id = ${operadorId} and data <= ${hoje()}
        order by data, criado_em limit 1
      )`;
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
