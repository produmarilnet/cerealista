import { formatarDinheiro, formatarNumero } from "./utils";
import type { Cobranca, ControleMaquina, Maquina, UsoMaquina } from "./types";

/** Tipos que mais aparecem numa cerealista — um toque preenche o campo. */
export const TIPOS_MAQUINA = [
  "TRATOR",
  "COLHEITADEIRA",
  "PULVERIZADOR",
  "DRONE",
  "CAMINHÃO",
  "PÁ CARREGADEIRA",
  "PLANTADEIRA",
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

/** O tipo do gasto é combustível? ("COMBUSTÍVEL", "combustivel", "Combustível do trator"…) */
export function ehCombustivel(categoria: string): boolean {
  return /^combust/i.test(categoria.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
}

export const NOME_CONTROLE: Record<ControleMaquina, string> = {
  horimetro: "Horímetro (horas)",
  km: "Hodômetro (km)",
  nenhum: "Sem relógio",
};

// ── A cobrança ─────────────────────────────────────────────────────────────

export const NOME_COBRANCA: Record<Cobranca, string> = {
  hora: "Por hora",
  km: "Por km",
  hectare: "Por hectare",
  tonelada: "Por tonelada",
  percentual: "Parte da colheita (%)",
};

export const DETALHE_COBRANCA: Record<Cobranca, string> = {
  hora: "Trator: horas trabalhadas × valor da hora.",
  km: "Caminhonete: km rodados × valor do km.",
  hectare: "Drone e pulverizador: hectares × valor do hectare.",
  tonelada: "Caminhão: toneladas levadas × valor da tonelada.",
  percentual: "Colheitadeira: fica com uma parte dos sacos colhidos.",
};

/** A unidade do que se cobra: "h", "km", "ha", "t" ou "sacos". */
export function unidadeCobranca(c: Cobranca): string {
  return { hora: "h", km: "km", hectare: "ha", tonelada: "t", percentual: "sacos" }[c];
}

/** "valor da hora", "valor do hectare"… */
export function nomeDoValor(c: Cobranca): string {
  return { hora: "valor da hora", km: "valor do km", hectare: "valor do hectare", tonelada: "valor da tonelada", percentual: "preço da saca" }[c];
}

/** 12.5, "hectare" → "12,5 ha". */
export function textoQuantidade(n: number, c: Cobranca): string {
  return `${formatarNumero(n)} ${unidadeCobranca(c)}`;
}

/** Como a máquina cobra, numa linha: "R$ 70,00 por hectare", "18% dos sacos (85 sacos por graneleiro)". */
export function textoCobranca(m: Pick<Maquina, "cobranca" | "valor_hora" | "percentual" | "sacos_por_graneleiro">): string {
  if (m.cobranca === "percentual") {
    const partes = [`${formatarNumero(m.percentual ?? 0, 2)}% dos sacos colhidos`];
    if (m.sacos_por_graneleiro) partes.push(`${formatarNumero(m.sacos_por_graneleiro)} sacos por graneleiro`);
    return partes.join(" · ");
  }
  if (!m.valor_hora) return NOME_COBRANCA[m.cobranca];
  const por = { hora: "hora", km: "km", hectare: "hectare", tonelada: "tonelada" }[m.cobranca];
  return `${formatarDinheiro(m.valor_hora)} por ${por}`;
}

/** Na colheitadeira: "300 sacos colhidos · 54 sacos para a máquina (18%) a R$ 80,00". */
export function textoColheita(u: Pick<UsoMaquina, "quantidade" | "percentual" | "preco_saca" | "graneleiros">): string {
  const pct = u.percentual ?? 0;
  const partes = [];
  if (u.graneleiros) partes.push(`${formatarNumero(u.graneleiros)} graneleiros`);
  partes.push(`${formatarNumero(u.quantidade)} sacos colhidos`);
  partes.push(`${formatarNumero((u.quantidade * pct) / 100)} sacos da máquina (${formatarNumero(pct, 2)}%)`);
  if (u.preco_saca) partes.push(`saca a ${formatarDinheiro(u.preco_saca)}`);
  return partes.join(" · ");
}

/**
 * Preços escritos nas observações da máquina, um por linha: "CAMIL 70,00".
 * Viram botões no lançamento do caminhão (o valor da tonelada muda com o destino).
 */
export function precosDasObservacoes(obs: string | null): { nome: string; valor: string }[] {
  if (!obs) return [];
  const achados: { nome: string; valor: string }[] = [];
  for (const linha of obs.split(/\r?\n/)) {
    const m = linha.trim().match(/^(?:.*?\b)?([A-ZÀ-Ú][A-ZÀ-Ú0-9 .&-]{1,40}?)\s+(?:R\$\s*)?(\d{1,6}(?:\.\d{3})*,\d{2})$/);
    if (m) achados.push({ nome: m[1].trim(), valor: m[2] });
  }
  return achados;
}

/** A leitura do relógio: "1.234,5 h" no horímetro, "85.300 km" no hodômetro. */
export function textoLeitura(n: number, controle: ControleMaquina): string {
  if (controle === "nenhum") return "";
  return controle === "km" ? `${formatarNumero(n, 0)} km` : `${formatarNumero(n)} h`;
}
