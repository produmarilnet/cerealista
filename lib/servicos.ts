import { formatarNumero } from "./utils";

// Contas do serviço da máquina (migration 0006). Sem "server-only": as telas
// do celular também usam.

/** Os serviços de todo dia, para escolher com um toque. */
export const SERVICOS_COMUNS = ["GRADEAR", "PLANTAR", "PULVERIZAR", "ADUBAR", "PASSAR ROLO", "TRANSPORTE"];

type Pausa = { leitura_pausa: number; leitura_volta: number | null };

/**
 * A última leitura anotada no serviço: a de partida, ou a da última pausa ou
 * volta. Toda leitura nova do serviço tem que ser maior ou igual a ela —
 * o horímetro só anda para frente.
 */
export function ultimaLeitura(leituraInicial: number, pausas: Pausa[]): number {
  let ultima = leituraInicial;
  for (const p of pausas) ultima = Math.max(ultima, p.leitura_pausa, p.leitura_volta ?? 0);
  return ultima;
}

/**
 * Horas trabalhadas = (final − inicial) menos o que o horímetro andou com o
 * serviço pausado (volta − pausa). Parada de verdade não anda o horímetro,
 * então quase sempre é só final − inicial.
 */
export function horasTrabalhadas(leituraInicial: number, leituraFinal: number, pausas: Pausa[]): number {
  let parado = 0;
  for (const p of pausas) {
    const volta = p.leitura_volta ?? leituraFinal;
    parado += Math.max(0, volta - p.leitura_pausa);
  }
  return Math.max(0, Math.round((leituraFinal - leituraInicial - parado) * 10) / 10);
}

/** "08:15", na hora de Brasília. */
export function horaDe(momento: string | Date | null): string {
  if (!momento) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(
    new Date(momento),
  );
}

/** "17/12 08:15", na hora de Brasília. */
export function diaEHoraDe(momento: string | Date | null): string {
  if (!momento) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(momento))
    .replace(",", "");
}

/** 1564.5 → "1.564,5". */
export function textoLeitura(n: number): string {
  return formatarNumero(n, 1);
}
