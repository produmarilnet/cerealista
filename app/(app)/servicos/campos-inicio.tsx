"use client";

import { useState } from "react";
import { Passo } from "@/components/assistente";
import { Atalhos } from "@/components/atalhos";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo, Selecao } from "@/components/ui";
import { textoLeitura } from "@/lib/servicos";

export type MaquinaLivre = { id: string; nome: string; controle: string; leitura_atual: number; setor_id: string | null };

/** Iniciar o serviço: máquina, plantação, quem opera, o que vai fazer e o horímetro de partida. */
export function CamposInicio({
  maquinas,
  setores,
  operadores,
  escolherOperador,
}: {
  maquinas: MaquinaLivre[];
  setores: { id: string; nome: string }[];
  operadores: { id: string; nome: string }[];
  /** O encarregado diz quem opera; o operador no celular é ele mesmo. */
  escolherOperador: boolean;
}) {
  const [maquinaId, setMaquinaId] = useState("");
  const maquina = maquinas.find((m) => m.id === maquinaId);
  const km = maquina?.controle === "km";

  return (
    <>
      <Passo titulo="Máquina">
        {maquinas.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhuma máquina livre: todas as que vão por hora já estão em serviço.</p>
        ) : (
          <EscolherUm
            name="maquina_id"
            rotulo="Máquina"
            obrigatorio
            mensagem="Escolha a máquina."
            aoMudar={setMaquinaId}
            opcoes={maquinas.map((m) => ({
              valor: m.id,
              texto: m.nome,
              detalhe: `parou em ${textoLeitura(m.leitura_atual)}${m.controle === "km" ? " km" : " h"}`,
            }))}
          />
        )}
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

      {escolherOperador && (
        <Passo titulo="Operador" dica="Quem vai operar. Se não for da equipe, escreva o nome.">
          <Rotulo texto="Operador da equipe">
            <Selecao name="operador_id" defaultValue="">
              <option value="">Ninguém da lista</option>
              {operadores.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.nome}
                </option>
              ))}
            </Selecao>
          </Rotulo>
          <Rotulo texto="Ou o nome de quem vai operar (opcional)">
            <Campo name="operador_nome" autoComplete="off" />
          </Rotulo>
        </Passo>
      )}

      <Passo titulo="O que vai fazer">
        <Rotulo texto="Serviço (opcional)">
          <AreaTexto name="descricao" rows={2} placeholder="Ex.: gradear o talhão 2" />
        </Rotulo>
        <Atalhos campo="descricao" opcoes={["GRADEAR", "PLANTAR", "PULVERIZAR", "ADUBAR", "PASSAR ROLO", "TRANSPORTE"]} />
      </Passo>

      <Passo
        titulo={km ? "KM inicial" : "Horímetro inicial"}
        dica={maquina ? `A última leitura anotada foi ${textoLeitura(maquina.leitura_atual)}. Confira no painel da máquina.` : undefined}
      >
        <Rotulo texto={km ? "KM do painel agora" : "Horímetro agora"}>
          <Campo
            key={maquinaId}
            name="leitura_inicial"
            inputMode="decimal"
            voz={false}
            defaultValue={maquina ? String(maquina.leitura_atual).replace(".", ",") : ""}
            placeholder="Ex.: 1564,5"
            autoComplete="off"
            required
          />
        </Rotulo>
      </Passo>
    </>
  );
}
