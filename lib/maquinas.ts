import { formatarNumero } from "./utils";
import type { ControleMaquina } from "./types";

/** Tipos que mais aparecem numa cerealista — um toque preenche o campo. */
export const TIPOS_MAQUINA = [
  "TRATOR",
  "PÁ CARREGADEIRA",
  "CAMINHÃO",
  "COLHEITADEIRA",
  "EMPILHADEIRA",
  "SECADOR",
  "GERADOR",
  "CAMINHONETE",
] as const;

export const CATEGORIAS_DESPESA = [
  "COMBUSTÍVEL",
  "MANUTENÇÃO",
  "PEÇA",
  "PNEU",
  "ÓLEO E FILTRO",
  "LAVAGEM",
  "DOCUMENTO E SEGURO",
  "OUTRO",
] as const;

export const NOME_CONTROLE: Record<ControleMaquina, string> = {
  horimetro: "Horímetro (horas)",
  km: "Hodômetro (km)",
  nenhum: "Sem relógio",
};

/** A unidade do que a máquina trabalha: "h" ou "km" (sem relógio conta em horas). */
export function unidade(controle: ControleMaquina): "h" | "km" {
  return controle === "km" ? "km" : "h";
}

/** 12.5, "horimetro" → "12,5 h". */
export function textoQuantidade(n: number, controle: ControleMaquina): string {
  return `${formatarNumero(n)} ${unidade(controle)}`;
}

/** A leitura do relógio: "1.234,5 h" no horímetro, "85.300 km" no hodômetro. */
export function textoLeitura(n: number, controle: ControleMaquina): string {
  if (controle === "nenhum") return "";
  return controle === "km" ? `${formatarNumero(n, 0)} km` : `${formatarNumero(n)} h`;
}

/** "valor da hora" ou "valor do km". */
export function nomeDoValor(controle: ControleMaquina): string {
  return controle === "km" ? "valor do km" : "valor da hora";
}
