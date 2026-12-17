"use client";

import { useState } from "react";
import { Passo } from "@/components/assistente";
import { Atalhos } from "@/components/atalhos";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import { CATEGORIAS_DESPESA, ehCombustivel } from "@/lib/maquinas";
import { textoQtd } from "@/lib/insumos";
import { formatarDinheiro, lerNumero } from "@/lib/utils";

export type Combustivel = { id: string; nome: string; unidade: string; saldo: number; preco_medio: number };

/**
 * O gasto da máquina. No COMBUSTÍVEL não se digita valor: primeiro os litros,
 * depois o tipo (diesel S10, S500…) — o preço do litro vem da compra lançada
 * pela nota em Insumos, e o abastecimento sai do estoque do diesel.
 */
export function CamposDespesa({ hoje, combustiveis }: { hoje: string; combustiveis: Combustivel[] }) {
  const [categoria, setCategoria] = useState("");
  const [litros, setLitros] = useState(NaN);
  const [tipoId, setTipoId] = useState("");
  const combustivel = ehCombustivel(categoria);
  const tipo = combustiveis.find((c) => c.id === tipoId);
  const valor = tipo && litros > 0 ? Math.round(litros * tipo.preco_medio * 100) / 100 : null;

  return (
    <>
      <Passo titulo="Tipo do gasto" dica="Toque num tipo ou escreva outro.">
        {/* o atalho e o microfone avisam pelo evento input, que sobe até aqui */}
        <div
          className="flex flex-col gap-3"
          onInput={(e) => {
            const alvo = e.target as HTMLInputElement;
            if (alvo.name === "categoria") setCategoria(alvo.value);
          }}
        >
          <Atalhos campo="categoria" opcoes={CATEGORIAS_DESPESA} />
          <Rotulo texto="Tipo">
            <Campo name="categoria" autoComplete="off" required minLength={2} />
          </Rotulo>
        </div>
      </Passo>

      {combustivel ? (
        <>
          <Passo titulo="Litros" dica="Quantos litros foram para a máquina.">
            <Rotulo texto="Litros">
              <Campo
                name="litros"
                inputMode="decimal"
                voz={false}
                placeholder="Ex.: 200"
                autoComplete="off"
                required
                onInput={(e) => setLitros(lerNumero(e.currentTarget.value))}
              />
            </Rotulo>
          </Passo>
          <Passo titulo="Combustível" dica="O preço do litro vem da compra lançada pela nota em Insumos.">
            {combustiveis.length === 0 ? (
              <p className="text-sm text-stone-500">Nenhum combustível cadastrado. Cadastre o diesel em Insumos.</p>
            ) : (
              <EscolherUm
                name="insumo_id"
                rotulo="Combustível"
                obrigatorio
                mensagem="Escolha o combustível."
                aoMudar={setTipoId}
                opcoes={combustiveis.map((c) => ({
                  valor: c.id,
                  texto: c.nome,
                  detalhe: c.preco_medio
                    ? `${formatarDinheiro(c.preco_medio)} o litro · tem ${textoQtd(c.saldo, c.unidade)}`
                    : "sem compra lançada",
                }))}
              />
            )}
            {tipo && !tipo.preco_medio && (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                Ainda não tem compra de {tipo.nome} lançada: o valor fica zerado. Lance a nota em Insumos.
              </p>
            )}
            {valor !== null && tipo?.preco_medio ? (
              <p className="text-sm text-stone-600">
                {textoQtd(litros, tipo.unidade)} × {formatarDinheiro(tipo.preco_medio)} = <strong>{formatarDinheiro(valor)}</strong>
              </p>
            ) : null}
            {/* só para a conferência mostrar o valor calculado */}
            <input type="hidden" data-conferir="Valor" data-texto={valor !== null ? formatarDinheiro(valor) : ""} />
          </Passo>
        </>
      ) : (
        <Passo titulo="Valor">
          <Rotulo texto="Valor (R$)">
            <Campo name="valor" inputMode="decimal" placeholder="0,00" autoComplete="off" required />
          </Rotulo>
        </Passo>
      )}

      <Passo titulo="Dia">
        <Rotulo texto="Dia do gasto">
          <Campo name="data" type="date" max={hoje} defaultValue={hoje} required />
        </Rotulo>
      </Passo>
      <Passo titulo={combustivel ? "Detalhe" : "Onde e o quê"}>
        {!combustivel && (
          <Rotulo texto="Fornecedor / oficina (opcional)">
            <Campo name="fornecedor" autoComplete="off" />
          </Rotulo>
        )}
        <Rotulo texto="Detalhe (opcional)">
          <AreaTexto name="descricao" rows={2} placeholder={combustivel ? "Ex.: tanque cheio" : "Ex.: troca do filtro de ar"} />
        </Rotulo>
      </Passo>
    </>
  );
}
