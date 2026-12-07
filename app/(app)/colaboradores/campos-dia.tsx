"use client";

import { Escolha, Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import type { Setor } from "@/lib/types";

/** Dia, dia todo ou meia, setor e o que fez — usado na ficha (um) e no "Lançar o dia" (vários). */
export function CamposDoDia({
  data,
  hoje,
  meia = false,
  setorId,
  descricao,
  setores,
  plural = false,
}: {
  data: string;
  hoje: string;
  meia?: boolean;
  setorId?: string | null;
  descricao?: string | null;
  setores: Setor[];
  plural?: boolean;
}) {
  return (
    <>
      <Passo titulo="Dia">
        <Rotulo texto="Dia trabalhado">
          <Campo name="data" type="date" max={hoje} defaultValue={data} required />
        </Rotulo>
      </Passo>

      <Passo titulo="Como foi">
        <Escolha
          name="como"
          rotulo={plural ? "Trabalharam" : "Trabalhou"}
          inicial={meia ? "meia" : "todo"}
          opcoes={[
            { valor: "todo", texto: "Dia todo", detalhe: "Vale a diária inteira (verde)." },
            { valor: "meia", texto: "Meia diária", detalhe: "Vale a metade (amarelo)." },
          ]}
        />
      </Passo>

      <Passo titulo="Setor" dica="Onde trabalhou. É para onde vai o custo da diária.">
        <EscolherUm
          name="setor_id"
          rotulo="Setor"
          inicial={setorId}
          obrigatorio
          mensagem="Escolha o setor."
          opcoes={setores.filter((s) => s.ativo || s.id === setorId).map((s) => ({ valor: s.id, texto: s.nome }))}
        />
      </Passo>

      <Passo titulo="O que fez">
        <Rotulo texto={plural ? "O que fizeram (opcional)" : "O que fez (opcional)"}>
          <AreaTexto name="descricao" rows={3} defaultValue={descricao ?? ""} placeholder="Ex.: descarga de soja, limpeza da moega" />
        </Rotulo>
      </Passo>
    </>
  );
}
