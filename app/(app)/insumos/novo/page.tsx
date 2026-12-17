import { exigirUsuario } from "@/lib/auth";
import { CATEGORIAS_INSUMO, type CategoriaInsumo } from "@/lib/types";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { salvarInsumo } from "../actions";
import { CamposInsumo } from "../campos-insumo";

export default async function NovoInsumoPage({ searchParams }: { searchParams: { tipo?: string } }) {
  await exigirUsuario("gerenciarInsumos");
  const tipo = (CATEGORIAS_INSUMO as readonly string[]).includes(searchParams.tipo ?? "") ? (searchParams.tipo as CategoriaInsumo) : undefined;
  return (
    <>
      <Voltar href="/insumos">Insumos</Voltar>
      <Titulo>Novo insumo</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarInsumo.bind(null, null)} textoBotao="Cadastrar insumo">
          <CamposInsumo categoriaInicial={tipo} />
        </Assistente>
      </Cartao>
    </>
  );
}
