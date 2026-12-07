import "server-only";
import { sql } from "./db";
import type { Setor } from "./types";

/** Os setores, os ativos primeiro (por nome). */
export async function listarSetores(): Promise<Setor[]> {
  return sql<Setor[]>`select id, nome, ativo from setores order by ativo desc, nome`;
}

/** id → nome, para mostrar o setor de cada lançamento. */
export function nomesDosSetores(setores: Setor[]): Map<string, string> {
  return new Map(setores.map((s) => [s.id, s.nome]));
}
