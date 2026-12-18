import type { Papel } from "./types";

// Quem pode o quê. Cada módulo novo ganha uma linha aqui.
export const PODE = {
  gerenciarUsuarios: ["admin"],

  // ── Setores ──
  verSetores: ["admin", "financeiro", "encarregado", "visualizador"],
  // cadastro da plantação e os outros gastos dela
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
  // o serviço com horímetro: iniciar, pausar, continuar e finalizar. O operador
  // só mexe no serviço que ele abriu; os outros, em qualquer um.
  operarMaquina: ["admin", "financeiro", "encarregado", "operador"],
  // a ordem: mandar uma máquina e um colaborador para uma plantação (o operador inicia)
  direcionarMaquina: ["admin", "financeiro", "encarregado"],
  // cadastro, valor da hora e despesas (combustível, manutenção…)
  gerenciarMaquinas: ["admin", "financeiro"],

  // ── Insumos (semente, adubo, ureia, defensivo, combustível) ──
  verInsumos: ["admin", "financeiro", "encarregado", "visualizador"],
  // tirar do depósito para a plantação (sem ver preço)
  lancarInsumo: ["admin", "financeiro", "encarregado"],
  // cadastro e compra (entrada com preço)
  gerenciarInsumos: ["admin", "financeiro"],
} satisfies Record<string, readonly Papel[]>;

export type Permissao = keyof typeof PODE;

export function pode(papel: Papel, permissao: Permissao): boolean {
  return (PODE[permissao] as readonly Papel[]).includes(papel);
}
