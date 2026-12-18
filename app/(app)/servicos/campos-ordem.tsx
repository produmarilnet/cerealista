"use client";

import { useState } from "react";
import { Passo } from "@/components/assistente";
import { Atalhos } from "@/components/atalhos";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import { SERVICOS_COMUNS } from "@/lib/servicos";

export type MaquinaDaOrdem = { id: string; nome: string; setor_id: string | null; em_servico: string | null };
export type ColaboradorDaOrdem = { id: string; nome: string; apelido: string | null; funcao: string | null; tem_acesso: boolean };

/** A ordem: qual máquina, quem vai, para qual plantação, o que fazer e em que dia. */
export function CamposOrdem({
  maquinas,
  setores,
  colaboradores,
  hoje,
}: {
  maquinas: MaquinaDaOrdem[];
  setores: { id: string; nome: string }[];
  colaboradores: ColaboradorDaOrdem[];
  hoje: string;
}) {
  const [maquinaId, setMaquinaId] = useState("");
  const maquina = maquinas.find((m) => m.id === maquinaId);

  return (
    <>
      <Passo titulo="Máquina" dica="As que trabalham por hora ou por km.">
        <EscolherUm
          name="maquina_id"
          rotulo="Máquina"
          obrigatorio
          mensagem="Escolha a máquina."
          aoMudar={setMaquinaId}
          opcoes={maquinas.map((m) => ({
            valor: m.id,
            texto: m.nome,
            detalhe: m.em_servico ? `em serviço agora: ${m.em_servico}` : "livre",
          }))}
        />
      </Passo>

      <Passo titulo="Colaborador" dica="Quem vai operar. A ordem aparece no celular dele.">
        <EscolherUm
          name="colaborador_id"
          rotulo="Colaborador"
          obrigatorio
          mensagem="Escolha o colaborador."
          opcoes={colaboradores.map((c) => ({
            valor: c.id,
            texto: c.apelido ? `${c.nome} (${c.apelido})` : c.nome,
            detalhe: [c.funcao, !c.tem_acesso && "sem acesso no celular"].filter(Boolean).join(" · ") || undefined,
          }))}
        />
      </Passo>

      <Passo titulo="Plantação" dica="Onde a máquina vai trabalhar. É para lá que vão as horas.">
        <EscolherUm
          key={maquinaId}
          name="setor_id"
          rotulo="Plantação"
          inicial={maquina?.setor_id && setores.some((s) => s.id === maquina.setor_id) ? maquina.setor_id : null}
          obrigatorio
          mensagem="Escolha a plantação."
          opcoes={setores.map((s) => ({ valor: s.id, texto: s.nome }))}
        />
      </Passo>

      <Passo titulo="O que é para fazer">
        <Rotulo texto="Serviço (opcional)">
          <AreaTexto name="descricao" rows={2} placeholder="Ex.: gradear o talhão 2" />
        </Rotulo>
        <Atalhos campo="descricao" opcoes={SERVICOS_COMUNS} />
      </Passo>

      <Passo titulo="Dia">
        <Rotulo texto="Dia do serviço">
          <Campo name="data" type="date" min={hoje} defaultValue={hoje} required />
        </Rotulo>
      </Passo>
    </>
  );
}
