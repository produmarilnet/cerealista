"use client";

import { useState } from "react";
import { Escolha, Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo, Selecao } from "@/components/ui";
import type { MaquinaComLeitura, Setor } from "@/lib/types";

const numeroParaCampo = (n: number) => String(n).replace(".", ",");

export function CamposUso({
  maquina,
  setores,
  operadores,
  hoje,
  ultimo,
}: {
  maquina: MaquinaComLeitura;
  setores: Setor[];
  operadores: { id: string; nome: string }[];
  hoje: string;
  ultimo: { operador_id: string | null; operador_nome: string | null } | null;
}) {
  const temRelogio = maquina.controle !== "nenhum";
  const km = maquina.controle === "km";
  // com relógio dá para lançar pela marcação (começo e fim) ou direto as horas
  const [jeito, setJeito] = useState<"marcacao" | "direto">(temRelogio ? "marcacao" : "direto");

  return (
    <>
      <Passo titulo="Dia">
        <Rotulo texto="Dia do trabalho">
          <Campo name="data" type="date" max={hoje} defaultValue={hoje} required />
        </Rotulo>
      </Passo>

      <Passo titulo="Setor" dica="Onde a máquina trabalhou. É para onde vai o custo.">
        <EscolherUm
          name="setor_id"
          rotulo="Setor"
          inicial={maquina.setor_id}
          obrigatorio
          mensagem="Escolha o setor."
          opcoes={setores.filter((s) => s.ativo).map((s) => ({ valor: s.id, texto: s.nome }))}
        />
      </Passo>

      <Passo titulo="Operador" dica="Quem estava na máquina. Se não for da equipe, escreva o nome.">
        <Rotulo texto="Operador da equipe">
          <Selecao name="operador_id" defaultValue={ultimo?.operador_id ?? ""}>
            <option value="">Ninguém da lista</option>
            {operadores.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </Selecao>
        </Rotulo>
        <Rotulo texto="Ou o nome de quem operou (opcional)">
          <Campo name="operador_nome" defaultValue={ultimo && !ultimo.operador_id ? (ultimo.operador_nome ?? "") : ""} autoComplete="off" />
        </Rotulo>
      </Passo>

      <Passo titulo={km ? "Quanto rodou" : "Quanto trabalhou"}>
        {temRelogio && (
          <Escolha
            name="jeito"
            rotulo="Como lançar"
            valor={jeito}
            aoMudar={setJeito}
            opcoes={[
              { valor: "marcacao", texto: km ? "Pelo hodômetro" : "Pelo horímetro", detalhe: "Começo e fim do relógio." },
              { valor: "direto", texto: km ? "Os km direto" : "As horas direto", detalhe: "Quando não anotou o relógio." },
            ]}
          />
        )}
        {jeito === "marcacao" ? (
          <>
            <Rotulo texto={km ? "Hodômetro no começo (km)" : "Horímetro no começo"}>
              <Campo name="leitura_inicial" inputMode="decimal" voz={false} defaultValue={numeroParaCampo(maquina.leitura_atual)} autoComplete="off" required />
            </Rotulo>
            <Rotulo texto={km ? "Hodômetro no fim (km)" : "Horímetro no fim"}>
              <Campo name="leitura_final" inputMode="decimal" voz={false} autoComplete="off" required />
            </Rotulo>
          </>
        ) : (
          <Rotulo texto={km ? "Km rodados" : "Horas trabalhadas"}>
            <Campo name="quantidade" inputMode="decimal" voz={false} placeholder={km ? "Ex.: 120" : "Ex.: 6,5"} autoComplete="off" required />
          </Rotulo>
        )}
      </Passo>

      <Passo titulo="O que fez">
        <Rotulo texto="O que fez (opcional)">
          <AreaTexto name="descricao" rows={2} placeholder="Ex.: carregou caminhões de milho" />
        </Rotulo>
      </Passo>
    </>
  );
}
