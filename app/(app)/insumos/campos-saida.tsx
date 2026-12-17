"use client";

import { useState } from "react";
import { Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import { NOME_CATEGORIA, textoQtd } from "@/lib/insumos";
import type { InsumoComSaldo, Setor } from "@/lib/types";

/**
 * O que foi para a plantação. Vem da ficha do insumo (insumo fixo) ou da
 * plantação (plantação fixa); o outro se escolhe aqui. Combustível é
 * abastecimento: pede a máquina no lugar da plantação e não vira custo dela.
 */
export function CamposSaida({
  insumos,
  setores,
  maquinas,
  insumoFixo,
  setorFixo,
  hoje,
  verPreco,
}: {
  insumos: InsumoComSaldo[];
  setores: Setor[];
  maquinas: { id: string; nome: string }[];
  insumoFixo?: string;
  setorFixo?: string;
  hoje: string;
  verPreco: boolean;
}) {
  const [insumoId, setInsumoId] = useState(insumoFixo ?? "");
  const insumo = insumos.find((i) => i.id === insumoId);
  const diesel = insumo?.categoria === "combustivel";
  return (
    <>
      {insumoFixo ? (
        <input type="hidden" name="insumo_id" value={insumoFixo} />
      ) : (
        <Passo titulo="Insumo" dica="O que foi para a plantação.">
          {insumos.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhum insumo cadastrado ainda. Cadastre em Insumos.</p>
          ) : (
            <EscolherUm
              name="insumo_id"
              rotulo="Insumo"
              obrigatorio
              mensagem="Escolha o insumo."
              aoMudar={setInsumoId}
              opcoes={insumos.map((i) => ({
                valor: i.id,
                texto: i.nome,
                detalhe: `${NOME_CATEGORIA[i.categoria]} · tem ${textoQtd(i.saldo, i.unidade)}`,
              }))}
            />
          )}
        </Passo>
      )}

      {diesel ? (
        <Passo titulo="Máquina" dica="Qual máquina abasteceu. O diesel é só para conferência: não entra no custo da plantação.">
          <EscolherUm
            name="maquina_id"
            rotulo="Máquina"
            obrigatorio
            mensagem="Escolha a máquina."
            opcoes={maquinas.map((m) => ({ valor: m.id, texto: m.nome }))}
          />
        </Passo>
      ) : setorFixo ? (
        <input type="hidden" name="setor_id" value={setorFixo} />
      ) : (
        <Passo titulo="Plantação" dica="Para onde foi. É para lá que vai o custo.">
          <EscolherUm
            name="setor_id"
            rotulo="Plantação"
            obrigatorio
            mensagem="Escolha a plantação."
            opcoes={setores.filter((s) => s.ativo).map((s) => ({ valor: s.id, texto: s.nome }))}
          />
        </Passo>
      )}

      <Passo titulo="Quanto" dica={insumo ? `No depósito: ${textoQtd(insumo.saldo, insumo.unidade)}.` : undefined}>
        <Rotulo texto="Dia">
          <Campo name="data" type="date" max={hoje} defaultValue={hoje} required />
        </Rotulo>
        <Rotulo texto={`Quantidade${insumo ? ` (${insumo.unidade})` : ""}`}>
          <Campo name="quantidade" inputMode="decimal" voz={false} placeholder={diesel ? "Ex.: 200" : "Ex.: 500"} autoComplete="off" required />
        </Rotulo>
        {verPreco && insumo && !insumo.preco_medio && (
          <Rotulo texto={`Preço por ${insumo.unidade} (opcional)`}>
            <Campo name="valor_unitario" inputMode="decimal" placeholder="0,00" autoComplete="off" />
          </Rotulo>
        )}
      </Passo>

      <Passo titulo="Detalhe">
        <Rotulo texto="Detalhe (opcional)">
          <AreaTexto name="descricao" rows={2} placeholder={diesel ? "Ex.: tanque cheio para gradear" : "Ex.: cobertura do talhão 2"} />
        </Rotulo>
      </Passo>
    </>
  );
}
