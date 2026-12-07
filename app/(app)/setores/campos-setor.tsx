"use client";

import { Passo } from "@/components/assistente";
import { Campo, Rotulo } from "@/components/ui";

export function CamposSetor({ nome }: { nome?: string }) {
  return (
    <Passo titulo="Nome do setor" dica="Onde a turma e as máquinas trabalham: recebimento, secador, armazém…">
      <Rotulo texto="Nome">
        <Campo name="nome" defaultValue={nome ?? ""} autoComplete="off" required minLength={2} />
      </Rotulo>
    </Passo>
  );
}
