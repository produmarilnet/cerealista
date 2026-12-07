import type { Papel } from "./types";

// Quem pode o quê. Cada módulo novo ganha uma linha aqui.
export const PODE = {
  gerenciarUsuarios: ["admin"],

  // ── Setores ──
  verSetores: ["admin", "financeiro", "encarregado", "visualizador"],
  gerenciarSetores: ["admin", "financeiro"],

  // ── Colaboradores ──
  verColaboradores: ["admin", "financeiro", "encarregado", "visualizador"],
  // cadastrar, corrigir e desligar a ficha
  gerenciarColaboradores: ["admin", "financeiro"],
  // marcar o dia trabalhado e confirmar a diária azul da comida
  lancarDiarias: ["admin", "financeiro", "encarregado"],
  // dinheiro: vale, serviço fechado e acerto (e ver o saldo de cada um)
  pagarColaboradores: ["admin", "financeiro"],

  // ── Alimentação ──
  verAlimentacao: ["admin", "financeiro", "encarregado", "visualizador"],
  marcarAlimentacao: ["admin", "financeiro", "encarregado"],
  valorRefeicao: ["admin", "financeiro"],

  // ── Máquinas ──
  verMaquinas: ["admin", "financeiro", "encarregado", "visualizador"],
  // lançar o uso do dia (horas, setor, operador)
  lancarUsoMaquina: ["admin", "financeiro", "encarregado"],
  // cadastro, valor da hora e despesas (combustível, manutenção…)
  gerenciarMaquinas: ["admin", "financeiro"],
} satisfies Record<string, readonly Papel[]>;

export type Permissao = keyof typeof PODE;

export function pode(papel: Papel, permissao: Permissao): boolean {
  return (PODE[permissao] as readonly Papel[]).includes(papel);
}
