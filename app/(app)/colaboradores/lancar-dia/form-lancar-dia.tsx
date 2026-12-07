"use client";

import { useState } from "react";
import { Assistente, Passo } from "@/components/assistente";
import { EscolherVarios } from "@/components/escolher";
import { Aviso } from "@/components/ui";
import type { Setor } from "@/lib/types";
import { lancarDiaDeVarios } from "../actions";
import { CamposDoDia } from "../campos-dia";

export function FormLancarDia({
  hoje,
  setores,
  opcoes,
}: {
  hoje: string;
  setores: Setor[];
  opcoes: { valor: string; texto: string; detalhe?: string }[];
}) {
  // Depois de lançar, o formulário volta limpo para o próximo setor; o aviso
  // do que foi lançado fica aqui fora para não sumir junto.
  const [vez, setVez] = useState(0);
  const [aviso, setAviso] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
      <Assistente
        key={vez}
        acao={lancarDiaDeVarios}
        textoBotao="Lançar diárias"
        aoSalvar={(r) => {
          setAviso(r.mensagem ?? "Lançado.");
          setVez((v) => v + 1);
        }}
      >
        <Passo titulo="Quem trabalhou">
          <EscolherVarios name="ids" rotulo="Quem trabalhou" opcoes={opcoes} mensagem="Marque quem trabalhou." />
        </Passo>
        <CamposDoDia data={hoje} hoje={hoje} setores={setores} plural />
      </Assistente>
    </div>
  );
}
