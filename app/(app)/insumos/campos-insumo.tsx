"use client";

import { useState } from "react";
import { Escolha, Passo } from "@/components/assistente";
import { AreaTexto, Campo, Rotulo } from "@/components/ui";
import { DETALHE_CATEGORIA, NOME_CATEGORIA, UNIDADES, UNIDADE_PADRAO } from "@/lib/insumos";
import { CATEGORIAS_INSUMO, type CategoriaInsumo, type Insumo } from "@/lib/types";

export function CamposInsumo({ insumo, categoriaInicial }: { insumo?: Insumo; categoriaInicial?: CategoriaInsumo }) {
  const [categoria, setCategoria] = useState<CategoriaInsumo>(insumo?.categoria ?? categoriaInicial ?? "adubo");
  const [unidade, setUnidade] = useState<string>(insumo?.unidade ?? UNIDADE_PADRAO[categoria]);
  return (
    <>
      <Passo titulo="Tipo">
        <Escolha
          name="categoria"
          rotulo="Tipo do insumo"
          valor={categoria}
          aoMudar={(c) => {
            setCategoria(c);
            if (!insumo) setUnidade(UNIDADE_PADRAO[c]);
          }}
          opcoes={CATEGORIAS_INSUMO.map((c) => ({ valor: c, texto: NOME_CATEGORIA[c], detalhe: DETALHE_CATEGORIA[c] }))}
        />
      </Passo>

      <Passo titulo="Nome" dica="Do jeito que vem na nota: UREIA, NPK 04-14-08, SEMENTE ARROZ IRGA 424, DIESEL S10…">
        <Rotulo texto="Nome">
          <Campo name="nome" defaultValue={insumo?.nome ?? ""} autoComplete="off" required minLength={2} />
        </Rotulo>
      </Passo>

      <Passo titulo="Unidade" dica="Em que se conta o saldo e o uso na plantação.">
        <Escolha
          name="unidade"
          rotulo="Unidade"
          valor={(UNIDADES as readonly string[]).includes(unidade) ? unidade : "KG"}
          aoMudar={setUnidade}
          opcoes={UNIDADES.map((u) => ({
            valor: u,
            texto: { KG: "Quilo (KG)", SACO: "Saco", L: "Litro (L)", T: "Tonelada (T)", UN: "Unidade" }[u],
          }))}
        />
      </Passo>

      <Passo titulo="Observações">
        <Rotulo texto="Observações (opcional)">
          <AreaTexto name="observacoes" rows={2} defaultValue={insumo?.observacoes ?? ""} placeholder="Ex.: saco de 50 kg" />
        </Rotulo>
      </Passo>
    </>
  );
}
