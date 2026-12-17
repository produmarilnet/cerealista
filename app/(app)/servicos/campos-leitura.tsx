"use client";

import { Passo } from "@/components/assistente";
import { Atalhos } from "@/components/atalhos";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";

/** Pausar, continuar e finalizar: o horímetro de agora e, conforme o caso, o motivo ou a observação. */
export function CamposLeitura({
  titulo,
  rotulo,
  dica,
  inicial,
  extra,
}: {
  titulo: string;
  rotulo: string;
  dica?: string;
  /** Já vem preenchido quando a máquina estava parada (a volta da pausa, o fim pausado). */
  inicial?: number | null;
  extra?: "motivo" | "observacao";
}) {
  return (
    <>
      <Passo titulo={titulo} dica={dica}>
        <Rotulo texto={rotulo}>
          <Campo
            name="leitura"
            inputMode="decimal"
            voz={false}
            defaultValue={inicial != null ? String(inicial).replace(".", ",") : ""}
            placeholder="Ex.: 1564,5"
            autoComplete="off"
            required
          />
        </Rotulo>
      </Passo>
      {extra === "motivo" && (
        <Passo titulo="Motivo">
          <Rotulo texto="Por que parou (opcional)">
            <Campo name="motivo" autoComplete="off" />
          </Rotulo>
          <Atalhos campo="motivo" opcoes={["ALMOÇO", "CHUVA", "ABASTECER", "QUEBROU", "FIM DO EXPEDIENTE"]} />
        </Passo>
      )}
      {extra === "observacao" && (
        <Passo titulo="Observação">
          <Rotulo texto="Como foi o serviço (opcional)">
            <AreaTexto name="observacao" rows={2} placeholder="Ex.: terminou o talhão 2" />
          </Rotulo>
        </Passo>
      )}
    </>
  );
}
