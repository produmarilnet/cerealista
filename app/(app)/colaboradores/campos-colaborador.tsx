"use client";

import { useState } from "react";
import { Atalhos } from "@/components/atalhos";
import { Escolha, Passo } from "@/components/assistente";
import { EscolherUm } from "@/components/escolher";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import { DETALHE_TIPO, FUNCOES_COMUNS, NOME_TIPO } from "@/lib/colaboradores";
import { TIPOS_COLABORADOR, type Colaborador, type Setor, type TipoColaborador } from "@/lib/types";
import { dinheiroParaCampo, mascaraCpf, mascaraTelefone } from "@/lib/utils";

/** Os passos do cadastro — iguais para colaborador novo e para corrigir. */
export function CamposColaborador({
  colaborador,
  setores,
  nomeInicial,
}: {
  colaborador?: Colaborador;
  setores: Setor[];
  nomeInicial?: string; // pessoa da comida que ainda não tem ficha
}) {
  const [tipo, setTipo] = useState<TipoColaborador>(colaborador?.tipo ?? "diarista");
  const novo = !colaborador;

  return (
    <>
      <Passo titulo="Nome">
        <Rotulo texto="Nome completo">
          <Campo name="nome" defaultValue={colaborador?.nome ?? nomeInicial} autoComplete="off" required minLength={3} />
        </Rotulo>
        <Rotulo texto="Apelido (opcional)">
          <Campo name="apelido" defaultValue={colaborador?.apelido ?? ""} autoComplete="off" />
        </Rotulo>
      </Passo>

      <Passo titulo="Como é pago">
        <Escolha
          name="tipo"
          rotulo="Como é pago"
          valor={tipo}
          aoMudar={setTipo}
          opcoes={TIPOS_COLABORADOR.map((t) => ({ valor: t, texto: NOME_TIPO[t], detalhe: DETALHE_TIPO[t] }))}
        />
      </Passo>

      {tipo === "clt" ? (
        <Passo titulo="Salário" dica="O salário do mês. No fim do mês o acerto paga o salário menos os vales.">
          <Rotulo texto="Salário do mês (R$)">
            <Campo
              name="salario_mensal"
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              defaultValue={colaborador?.salario_mensal ? dinheiroParaCampo(colaborador.salario_mensal) : ""}
              required
            />
          </Rotulo>
        </Passo>
      ) : (
        <Passo
          titulo="Valor da diária"
          dica={
            tipo === "empreiteiro"
              ? "Se ele também vem de diária avulsa, o valor do dia. Pode deixar em branco."
              : "Quanto vale um dia de trabalho. A meia diária vale a metade."
          }
        >
          <Rotulo texto={tipo === "empreiteiro" ? "Valor da diária (opcional)" : "Valor da diária (R$)"}>
            <Campo
              name="valor_diaria"
              inputMode="decimal"
              placeholder="0,00"
              autoComplete="off"
              defaultValue={colaborador?.valor_diaria ? dinheiroParaCampo(colaborador.valor_diaria) : ""}
              required={tipo === "diarista"}
            />
          </Rotulo>
        </Passo>
      )}

      <Passo titulo="Função" dica="Toque numa função ou escreva outra.">
        <Atalhos campo="funcao" opcoes={FUNCOES_COMUNS} />
        <Rotulo texto="Função (opcional)">
          <Campo name="funcao" defaultValue={colaborador?.funcao ?? ""} autoComplete="off" />
        </Rotulo>
      </Passo>

      <Passo titulo="Setor de costume" dica="Onde ele costuma trabalhar. Vem marcado ao lançar o dia; dá para trocar.">
        <EscolherUm
          name="setor_id"
          rotulo="Setor (opcional)"
          inicial={colaborador?.setor_id}
          opcoes={setores.filter((s) => s.ativo || s.id === colaborador?.setor_id).map((s) => ({ valor: s.id, texto: s.nome }))}
        />
      </Passo>

      <Passo titulo="Telefone e PIX" dica="A chave PIX fica na ficha para pagar sem procurar no WhatsApp.">
        <Rotulo texto="Telefone (opcional)">
          <Campo
            name="telefone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="(00) 00000-0000"
            defaultValue={colaborador?.telefone ?? ""}
            onChange={(e) => {
              e.target.value = mascaraTelefone(e.target.value);
            }}
          />
        </Rotulo>
        <Rotulo texto="Chave PIX (opcional)">
          <Campo name="chave_pix" defaultValue={colaborador?.chave_pix ?? ""} autoComplete="off" voz={false} />
        </Rotulo>
        <Rotulo texto="CPF (opcional)">
          <Campo
            name="cpf"
            inputMode="numeric"
            autoComplete="off"
            voz={false}
            placeholder="000.000.000-00"
            defaultValue={colaborador?.cpf ?? ""}
            onChange={(e) => {
              e.target.value = mascaraCpf(e.target.value);
            }}
          />
        </Rotulo>
      </Passo>

      {novo && (
        <Passo titulo="Alimentação" dica="Quem come entra na lista da Alimentação já ligado a esta ficha.">
          <Escolha
            name="come"
            rotulo="Come a quentinha?"
            inicial="sim"
            opcoes={[
              { valor: "sim", texto: "Sim", detalhe: "Marcar a comida dele já lança a diária azul." },
              { valor: "nao", texto: "Não" },
            ]}
          />
        </Passo>
      )}

      <Passo titulo="Observações">
        <Rotulo texto="Observações (opcional)">
          <AreaTexto name="observacoes" rows={3} defaultValue={colaborador?.observacoes ?? ""} />
        </Rotulo>
      </Passo>
    </>
  );
}
