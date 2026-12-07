import type { DiaTrabalhado, TipoColaborador } from "./types";

export const NOME_TIPO: Record<TipoColaborador, string> = {
  diarista: "Diarista",
  empreiteiro: "Empreiteiro",
  clt: "Carteira assinada",
};

export const DETALHE_TIPO: Record<TipoColaborador, string> = {
  diarista: "Ganha por dia trabalhado.",
  empreiteiro: "Ganha por serviço fechado (empreita).",
  clt: "Salário do mês; no fim do mês paga o salário menos os vales.",
};

/** Funções que mais aparecem numa cerealista — um toque preenche o campo. */
export const FUNCOES_COMUNS = [
  "AJUDANTE GERAL",
  "OPERADOR DE MÁQUINA",
  "OPERADOR DE SECADOR",
  "CLASSIFICADOR",
  "BALANCEIRO",
  "MOTORISTA",
  "MECÂNICO",
  "SOLDADOR",
  "ELETRICISTA",
  "VIGIA",
] as const;

/** A cor do dia no calendário, igual ao PRODUMAR. */
export type CorDoDia = "verde" | "amarelo" | "azul" | "cinza";

export function corDoDia(d: Pick<DiaTrabalhado, "acerto_id" | "a_confirmar" | "meia">): CorDoDia {
  if (d.acerto_id) return "cinza";
  if (d.a_confirmar) return "azul";
  return d.meia ? "amarelo" : "verde";
}

export const CLASSE_COR_DIA: Record<CorDoDia, string> = {
  verde: "bg-green-500 text-white",
  amarelo: "bg-amber-400 text-amber-950",
  azul: "bg-sky-500 text-white",
  cinza: "bg-stone-300 text-stone-700",
};

export const LEGENDA_COR_DIA: Record<CorDoDia, string> = {
  verde: "Dia todo",
  amarelo: "Meia diária",
  azul: "A confirmar (veio da comida)",
  cinza: "Já acertado",
};

/** As semanas do mês para o calendário: cada célula é "AAAA-MM-DD" ou null (fora do mês). */
export function semanasDoMes(mes: string): (string | null)[][] {
  const [a, m] = mes.split("-").map(Number);
  const primeiro = new Date(Date.UTC(a, m - 1, 1)).getUTCDay();
  const ultimo = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const celulas: (string | null)[] = Array(primeiro).fill(null);
  for (let d = 1; d <= ultimo; d++) celulas.push(`${mes}-${String(d).padStart(2, "0")}`);
  while (celulas.length % 7) celulas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7));
  return semanas;
}

/** 3 → "3 diárias"; 2.5 → "2½ diárias"; 0.5 → "meia diária". */
export function textoDiarias(qtd: number): string {
  if (qtd === 0.5) return "meia diária";
  const inteiro = Math.floor(qtd);
  const meia = qtd - inteiro >= 0.5;
  const numero = `${inteiro}${meia ? "½" : ""}`;
  return `${numero} ${qtd <= 1 ? "diária" : "diárias"}`;
}
