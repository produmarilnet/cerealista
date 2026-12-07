"use client";

import { Passo } from "@/components/assistente";
import { AreaTexto, Campo, Rotulo, Selecao } from "@/components/ui";
import type { PessoaDaComida } from "@/lib/types";

export function CamposPessoa({
  pessoa,
  fichas,
}: {
  pessoa?: PessoaDaComida;
  fichas: { id: string; nome: string }[]; // fichas de colaborador que ainda não estão na lista (mais a desta pessoa)
}) {
  return (
    <>
      <Passo titulo="Nome">
        <Rotulo texto="Nome">
          <Campo name="nome" defaultValue={pessoa?.nome ?? ""} autoComplete="off" required minLength={2} />
        </Rotulo>
      </Passo>
      <Passo
        titulo="Ficha de colaborador"
        dica="Ligada à ficha, marcar a comida dele lança a diária azul no mesmo setor. Quem só veio comer (motorista, visita) fica sem ficha."
      >
        <Rotulo texto="Ficha">
          <Selecao name="colaborador_id" defaultValue={pessoa?.colaborador_id ?? ""}>
            <option value="">Sem ficha — só come</option>
            {fichas.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome}
              </option>
            ))}
          </Selecao>
        </Rotulo>
      </Passo>
      <Passo titulo="Observação">
        <Rotulo texto="Quem é, o que veio fazer (opcional)">
          <AreaTexto name="observacao" rows={2} defaultValue={pessoa?.observacao ?? ""} placeholder="Ex.: motorista da carreta" />
        </Rotulo>
      </Passo>
    </>
  );
}
