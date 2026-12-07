"use client";

import { useState } from "react";
import { Atalhos } from "@/components/atalhos";
import { Escolha, Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import { NOME_CONTROLE, TIPOS_MAQUINA } from "@/lib/maquinas";
import type { ControleMaquina, Maquina, Setor } from "@/lib/types";
import { dinheiroParaCampo } from "@/lib/utils";

export function CamposMaquina({ maquina, setores }: { maquina?: Maquina; setores: Setor[] }) {
  const [controle, setControle] = useState<ControleMaquina>(maquina?.controle ?? "horimetro");
  return (
    <>
      <Passo titulo="Nome e tipo" dica="Um nome que todo mundo reconhece: Trator MF 275, Pá carregadeira 2…">
        <Rotulo texto="Nome">
          <Campo name="nome" defaultValue={maquina?.nome ?? ""} autoComplete="off" required minLength={2} />
        </Rotulo>
        <Atalhos campo="tipo" opcoes={TIPOS_MAQUINA} />
        <Rotulo texto="Tipo (opcional)">
          <Campo name="tipo" defaultValue={maquina?.tipo ?? ""} autoComplete="off" />
        </Rotulo>
      </Passo>

      <Passo titulo="Marca, modelo e ano">
        <Rotulo texto="Marca (opcional)">
          <Campo name="marca" defaultValue={maquina?.marca ?? ""} autoComplete="off" />
        </Rotulo>
        <Rotulo texto="Modelo (opcional)">
          <Campo name="modelo" defaultValue={maquina?.modelo ?? ""} autoComplete="off" />
        </Rotulo>
        <Rotulo texto="Ano (opcional)">
          <Campo name="ano" inputMode="numeric" voz={false} defaultValue={maquina?.ano ?? ""} placeholder="Ex.: 2018" autoComplete="off" />
        </Rotulo>
      </Passo>

      <Passo titulo="Identificação" dica="Placa só do que roda na rua. Nº de série, chassi ou patrimônio para achar a máquina nos papéis.">
        <Rotulo texto="Placa (opcional)">
          <Campo name="placa" defaultValue={maquina?.placa ?? ""} autoComplete="off" voz={false} />
        </Rotulo>
        <Rotulo texto="Nº de série / chassi / patrimônio (opcional)">
          <Campo name="identificacao" defaultValue={maquina?.identificacao ?? ""} autoComplete="off" voz={false} />
        </Rotulo>
      </Passo>

      <Passo titulo="Como mede o trabalho">
        <Escolha
          name="controle"
          rotulo="Relógio da máquina"
          valor={controle}
          aoMudar={setControle}
          opcoes={(["horimetro", "km", "nenhum"] as const).map((c) => ({
            valor: c,
            texto: NOME_CONTROLE[c],
            detalhe:
              c === "horimetro" ? "Trator, pá, secador: conta horas." : c === "km" ? "Caminhão e caminhonete: conta km." : "Lança as horas na mão.",
          }))}
        />
      </Passo>

      {controle !== "nenhum" && (
        <Passo titulo="Marcação de hoje" dica="O que o relógio marca agora. O sistema anda com a maior marcação lançada.">
          <Rotulo texto={controle === "km" ? "Hodômetro (km)" : "Horímetro (horas)"}>
            <Campo
              name="leitura_inicial"
              inputMode="decimal"
              voz={false}
              defaultValue={maquina ? String(maquina.leitura_inicial).replace(".", ",") : ""}
              placeholder="0"
              autoComplete="off"
            />
          </Rotulo>
        </Passo>
      )}

      <Passo
        titulo={controle === "km" ? "Valor do km" : "Valor da hora"}
        dica="Quanto vale o trabalho da máquina. É o custo que vai para o setor onde ela trabalhou. Pode deixar em branco."
      >
        <Rotulo texto={controle === "km" ? "Valor do km (opcional)" : "Valor da hora (opcional)"}>
          <Campo name="valor_hora" inputMode="decimal" placeholder="0,00" autoComplete="off" defaultValue={maquina?.valor_hora ? dinheiroParaCampo(maquina.valor_hora) : ""} />
        </Rotulo>
      </Passo>

      <Passo titulo="Setor de costume" dica="Onde ela costuma trabalhar. Vem marcado ao lançar o uso.">
        <EscolherUm
          name="setor_id"
          rotulo="Setor (opcional)"
          inicial={maquina?.setor_id}
          opcoes={setores.filter((s) => s.ativo || s.id === maquina?.setor_id).map((s) => ({ valor: s.id, texto: s.nome }))}
        />
      </Passo>

      <Passo titulo="Observações">
        <Rotulo texto="Observações (opcional)">
          <AreaTexto name="observacoes" rows={3} defaultValue={maquina?.observacoes ?? ""} />
        </Rotulo>
      </Passo>
    </>
  );
}
