import { formatarNumero } from "./utils";
import { CATEGORIAS_INSUMO, type CategoriaInsumo } from "./types";

export const NOME_CATEGORIA: Record<CategoriaInsumo, string> = {
  semente: "Semente",
  adubo: "Adubo",
  ureia: "Ureia",
  defensivo: "Defensivo",
  combustivel: "Combustível",
  outro: "Outro insumo",
};

/** No plural, para os totais da plantação. */
export const NOME_CATEGORIA_PLURAL: Record<CategoriaInsumo, string> = {
  semente: "Sementes",
  adubo: "Adubos",
  ureia: "Ureia",
  defensivo: "Defensivos",
  combustivel: "Combustível",
  outro: "Outros insumos",
};

export const DETALHE_CATEGORIA: Record<CategoriaInsumo, string> = {
  semente: "Semente de arroz, soja, milho…",
  adubo: "NPK, plantio, cobertura…",
  ureia: "Ureia de cobertura.",
  defensivo: "Herbicida, fungicida, inseticida…",
  combustivel: "Diesel e gasolina do tanque da fazenda. Só para conferência: não entra no custo da plantação.",
  outro: "Calcário, óleo, adjuvante…",
};

/** A unidade sugerida para cada tipo. */
export const UNIDADE_PADRAO: Record<CategoriaInsumo, string> = {
  semente: "KG",
  adubo: "KG",
  ureia: "KG",
  defensivo: "L",
  combustivel: "L",
  outro: "KG",
};

/**
 * O que entra no custo da plantação. O combustível fica de fora: a hora da
 * máquina já inclui o diesel, então o abastecimento é só para conferência
 * (quanto comprou × quanto cada máquina abasteceu × quanto ela trabalhou).
 */
export const CATEGORIAS_DE_CUSTO = CATEGORIAS_INSUMO.filter((c) => c !== "combustivel");

export const UNIDADES = ["KG", "SACO", "L", "T", "UN"] as const;

/** 1250.5, "KG" → "1.250,5 KG". */
export function textoQtd(n: number, unidade: string): string {
  return `${formatarNumero(n, 3)} ${unidade}`;
}
