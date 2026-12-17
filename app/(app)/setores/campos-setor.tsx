"use client";

import { Atalhos } from "@/components/atalhos";
import { Passo } from "@/components/assistente";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import type { Plantacao } from "@/lib/types";

export const CULTURAS = ["ARROZ", "SOJA", "MILHO", "FEIJÃO", "SORGO", "MILHETO"] as const;

const numeroParaCampo = (n: number | null | undefined) => (n ? String(n).replace(".", ",") : "");

/** O cadastro da plantação: cada setor é uma plantação ("ARROZ NO MARQUINHO"). */
export function CamposSetor({ setor }: { setor?: Plantacao }) {
  return (
    <>
      <Passo titulo="Nome da plantação" dica="O que é e onde fica, do jeito que todo mundo fala: Arroz no Marquinho, Soja da Baixada…">
        <Rotulo texto="Nome">
          <Campo name="nome" defaultValue={setor?.nome ?? ""} autoComplete="off" required minLength={2} placeholder="Ex.: Arroz no Marquinho" />
        </Rotulo>
      </Passo>

      <Passo titulo="Cultura" dica="Toque numa ou escreva outra.">
        <Atalhos campo="cultura" opcoes={CULTURAS} />
        <Rotulo texto="Cultura (opcional)">
          <Campo name="cultura" defaultValue={setor?.cultura ?? ""} autoComplete="off" />
        </Rotulo>
      </Passo>

      <Passo titulo="Área" dica="Com a área o sistema mostra quanto a plantação custa por hectare.">
        <Rotulo texto="Área em hectares (opcional)">
          <Campo name="area_ha" inputMode="decimal" voz={false} placeholder="Ex.: 120" autoComplete="off" defaultValue={numeroParaCampo(setor?.area_ha)} />
        </Rotulo>
      </Passo>

      <Passo titulo="Safra e plantio">
        <Rotulo texto="Safra (opcional)">
          <Campo name="safra" defaultValue={setor?.safra ?? ""} placeholder="Ex.: 2026/2027" autoComplete="off" voz={false} />
        </Rotulo>
        <Rotulo texto="Dia do plantio (opcional)">
          <Campo name="data_plantio" type="date" defaultValue={setor?.data_plantio ?? ""} />
        </Rotulo>
      </Passo>

      <Passo titulo="Observações">
        <Rotulo texto="Observações (opcional)">
          <AreaTexto name="observacoes" rows={3} defaultValue={setor?.observacoes ?? ""} />
        </Rotulo>
      </Passo>
    </>
  );
}
