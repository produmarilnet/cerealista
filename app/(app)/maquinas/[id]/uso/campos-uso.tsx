"use client";

import { useState, type MouseEvent } from "react";
import { Escolha, Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo, Selecao } from "@/components/ui";
import { precosDasObservacoes, textoCobranca } from "@/lib/maquinas";
import type { MaquinaComLeitura, Setor } from "@/lib/types";
import { dinheiroParaCampo, formatarNumero } from "@/lib/utils";

const numeroParaCampo = (n: number) => String(n).replace(".", ",");

/** Escreve num campo do formulário como se a pessoa tivesse digitado. */
function escrever(form: HTMLFormElement | null, campo: string, texto: string) {
  const alvo = form?.elements.namedItem(campo);
  if (!(alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement)) return;
  const prototipo = alvo instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototipo, "value")?.set?.call(alvo, texto);
  alvo.dispatchEvent(new Event("input", { bubbles: true }));
}

export function CamposUso({
  maquina,
  setores,
  operadores,
  hoje,
  ultimo,
  setorInicial,
  voltar,
  ultimoPrecoSaca,
}: {
  maquina: MaquinaComLeitura;
  setores: Setor[];
  operadores: { id: string; nome: string }[];
  hoje: string;
  ultimo: { operador_id: string | null; operador_nome: string | null } | null;
  setorInicial: string | null;
  voltar: "maquina" | "plantacao";
  ultimoPrecoSaca: number | null;
}) {
  const temRelogio = maquina.controle !== "nenhum";
  const cobranca = maquina.cobranca;
  const porRelogio = cobranca === "hora" || cobranca === "km";
  const km = cobranca === "km";
  // com relógio dá para lançar pela marcação (começo e fim) ou direto as horas
  const [jeito, setJeito] = useState<"marcacao" | "direto">(temRelogio && porRelogio ? "marcacao" : "direto");
  // colheitadeira: pelos graneleiros (quando o cadastro diz quantos sacos cabem) ou os sacos direto
  const [colheita, setColheita] = useState<"graneleiros" | "sacos">(maquina.sacos_por_graneleiro ? "graneleiros" : "sacos");
  const [graneleiros, setGraneleiros] = useState("");
  const precos = cobranca === "tonelada" ? precosDasObservacoes(maquina.observacoes) : [];

  const sacosDosGraneleiros = (() => {
    const n = Number(graneleiros.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 && maquina.sacos_por_graneleiro ? n * maquina.sacos_por_graneleiro : null;
  })();

  return (
    <>
      <input type="hidden" name="voltar" value={voltar} />
      <Passo titulo="Dia">
        <Rotulo texto="Dia do trabalho">
          <Campo name="data" type="date" max={hoje} defaultValue={hoje} required />
        </Rotulo>
      </Passo>

      <Passo titulo="Plantação" dica="Onde a máquina trabalhou. É para lá que vai o custo.">
        <EscolherUm
          name="setor_id"
          rotulo="Plantação"
          inicial={setorInicial ?? maquina.setor_id}
          obrigatorio
          mensagem="Escolha a plantação."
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

      {porRelogio && (
        <Passo titulo={km ? "Quanto rodou" : "Quanto trabalhou"} dica={textoCobranca(maquina)}>
          {temRelogio && (
            <Escolha
              name="jeito"
              rotulo="Como lançar"
              valor={jeito}
              aoMudar={setJeito}
              opcoes={[
                { valor: "marcacao", texto: maquina.controle === "km" ? "Pelo hodômetro" : "Pelo horímetro", detalhe: "Começo e fim do relógio." },
                { valor: "direto", texto: km ? "Os km direto" : "As horas direto", detalhe: "Quando não anotou o relógio." },
              ]}
            />
          )}
          {temRelogio && jeito === "marcacao" ? (
            <>
              <Rotulo texto={maquina.controle === "km" ? "Hodômetro no começo (km)" : "Horímetro no começo"}>
                <Campo name="leitura_inicial" inputMode="decimal" voz={false} defaultValue={numeroParaCampo(maquina.leitura_atual)} autoComplete="off" required />
              </Rotulo>
              <Rotulo texto={maquina.controle === "km" ? "Hodômetro no fim (km)" : "Horímetro no fim"}>
                <Campo name="leitura_final" inputMode="decimal" voz={false} autoComplete="off" required />
              </Rotulo>
            </>
          ) : (
            <Rotulo texto={km ? "Km rodados" : "Horas trabalhadas"}>
              <Campo name="quantidade" inputMode="decimal" voz={false} placeholder={km ? "Ex.: 120" : "Ex.: 6,5"} autoComplete="off" required />
            </Rotulo>
          )}
        </Passo>
      )}

      {(cobranca === "hectare" || cobranca === "tonelada") && (
        <Passo
          titulo={cobranca === "hectare" ? "Hectares" : "Toneladas"}
          dica={cobranca === "tonelada" ? "O valor da tonelada muda com o destino: toque no destino ou escreva o valor." : textoCobranca(maquina)}
        >
          <Rotulo texto={cobranca === "hectare" ? "Hectares feitos" : "Toneladas levadas"}>
            <Campo name="quantidade" inputMode="decimal" voz={false} placeholder={cobranca === "hectare" ? "Ex.: 25" : "Ex.: 32,5"} autoComplete="off" required />
          </Rotulo>
          {precos.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {precos.map((p) => (
                <button
                  key={p.nome}
                  type="button"
                  onClick={(e: MouseEvent<HTMLButtonElement>) => {
                    escrever(e.currentTarget.form, "valor_unidade", p.valor);
                    escrever(e.currentTarget.form, "descricao", `Destino ${p.nome}`);
                  }}
                  className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 hover:border-marca-400 hover:bg-marca-50"
                >
                  {p.nome} · R$ {p.valor}
                </button>
              ))}
            </div>
          )}
          <Rotulo texto={cobranca === "hectare" ? "Valor do hectare (R$)" : "Valor da tonelada (R$)"}>
            <Campo
              name="valor_unidade"
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              required
              defaultValue={maquina.valor_hora ? dinheiroParaCampo(maquina.valor_hora) : ""}
            />
          </Rotulo>
        </Passo>
      )}

      {cobranca === "percentual" && (
        <Passo titulo="Quanto colheu" dica={textoCobranca(maquina)}>
          {maquina.sacos_por_graneleiro ? (
            <Escolha
              name="jeito_colheita"
              rotulo="Como lançar"
              valor={colheita}
              aoMudar={setColheita}
              opcoes={[
                { valor: "graneleiros", texto: "Por graneleiro", detalhe: `Cada um = ${formatarNumero(maquina.sacos_por_graneleiro)} sacos.` },
                { valor: "sacos", texto: "Os sacos direto", detalhe: "Quando já sabe o total." },
              ]}
            />
          ) : null}
          {colheita === "graneleiros" && maquina.sacos_por_graneleiro ? (
            <>
              <Rotulo texto="Graneleiros colhidos">
                <Campo
                  name="graneleiros"
                  inputMode="decimal"
                  voz={false}
                  placeholder="Ex.: 4"
                  autoComplete="off"
                  required
                  value={graneleiros}
                  onChange={(e) => setGraneleiros(e.target.value)}
                />
              </Rotulo>
              {sacosDosGraneleiros !== null && (
                <p className="text-sm text-stone-600">
                  = <strong>{formatarNumero(sacosDosGraneleiros)} sacos</strong> colhidos ·{" "}
                  {formatarNumero((sacosDosGraneleiros * (maquina.percentual ?? 0)) / 100)} sacos para a máquina
                </p>
              )}
            </>
          ) : (
            <Rotulo texto="Sacos colhidos (bruto)">
              <Campo name="quantidade" inputMode="decimal" voz={false} placeholder="Ex.: 340" autoComplete="off" required />
            </Rotulo>
          )}
          <Rotulo texto="Preço da saca hoje (R$)">
            <Campo
              name="preco_saca"
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              required
              defaultValue={ultimoPrecoSaca ? dinheiroParaCampo(ultimoPrecoSaca) : ""}
            />
          </Rotulo>
        </Passo>
      )}

      {!porRelogio && temRelogio && (
        <Passo titulo="Relógio" dica="Só para o relógio da máquina andar. Pode deixar em branco.">
          <Rotulo texto={maquina.controle === "km" ? "Hodômetro no fim (opcional)" : "Horímetro no fim (opcional)"}>
            <Campo name="leitura_final" inputMode="decimal" voz={false} autoComplete="off" />
          </Rotulo>
        </Passo>
      )}

      <Passo titulo="O que fez">
        <Rotulo texto="O que fez (opcional)">
          <AreaTexto
            name="descricao"
            rows={2}
            placeholder={
              cobranca === "tonelada" ? "Ex.: Destino CAMIL" : cobranca === "hectare" ? "Ex.: aplicação de fungicida" : cobranca === "percentual" ? "Ex.: talhão 2" : "Ex.: gradagem"
            }
          />
        </Rotulo>
      </Passo>
    </>
  );
}
