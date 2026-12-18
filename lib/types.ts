export const PAPEIS = ["admin", "financeiro", "encarregado", "operador", "visualizador"] as const;
export type Papel = (typeof PAPEIS)[number];

export const NOME_PAPEL: Record<Papel, string> = {
  admin: "Administrador",
  financeiro: "Financeiro",
  encarregado: "Encarregado",
  operador: "Operador",
  visualizador: "Visualizador",
};

export type Usuario = {
  id: string;
  nome: string;
  email: string;
  papel: Papel;
  ativo: boolean;
  /** A ficha de quem entra com este login (migration 0008): é por ela que a ordem da máquina chega. */
  colaborador_id: string | null;
};

// ── Setores (migration 0001) ───────────────────────────────────────────────

export type Setor = { id: string; nome: string; ativo: boolean };

/** O setor é a plantação (migration 0005): "ARROZ NO MARQUINHO". */
export type Plantacao = Setor & {
  cultura: string | null;
  area_ha: number | null;
  safra: string | null;
  data_plantio: string | null;
  observacoes: string | null;
};

// ── Colaboradores (migration 0002) ─────────────────────────────────────────

export const TIPOS_COLABORADOR = ["diarista", "empreiteiro", "clt"] as const;
export type TipoColaborador = (typeof TIPOS_COLABORADOR)[number];

export type Colaborador = {
  id: string;
  nome: string;
  apelido: string | null;
  tipo: TipoColaborador;
  funcao: string | null;
  telefone: string | null;
  cpf: string | null;
  chave_pix: string | null;
  valor_diaria: number;
  salario_mensal: number;
  setor_id: string | null;
  observacoes: string | null;
  ativo: boolean;
};

/** Linha da view v_colaboradores: a ficha com o que ainda se deve. */
export type ColaboradorComSaldo = Colaborador & {
  dias_pendentes: number; // meia conta 0,5
  diarias_pendentes: number;
  azuis: number; // diárias da comida ainda a confirmar
  servicos_pendentes: number;
  vales_pendentes: number;
  a_receber: number;
  saldo: number;
  ultimo_dia: string | null;
  ultimo_acerto: string | null;
};

export type DiaTrabalhado = {
  id: string;
  colaborador_id: string;
  data: string; // AAAA-MM-DD
  setor_id: string | null;
  descricao: string | null;
  meia: boolean;
  valor_diaria: number;
  valor: number;
  a_confirmar: boolean;
  origem: "alimentacao" | null;
  acerto_id: string | null;
  registrado_por: string | null;
};

export type Vale = {
  id: string;
  colaborador_id: string;
  data: string;
  valor: number;
  observacao: string | null;
  acerto_id: string | null;
};

export type ServicoFechado = {
  id: string;
  colaborador_id: string;
  data: string;
  setor_id: string | null;
  descricao: string;
  valor: number;
  acerto_id: string | null;
};

export type Acerto = {
  id: string;
  colaborador_id: string;
  data: string;
  ate: string;
  mes_referencia: string | null;
  total_diarias: number;
  qtd_diarias: number;
  total_servicos: number;
  total_salario: number;
  total_vales: number;
  valor_pago: number;
  observacao: string | null;
};

// ── Alimentação (migration 0003) ───────────────────────────────────────────

export type PessoaDaComida = {
  id: string;
  nome: string;
  observacao: string | null;
  colaborador_id: string | null;
  ativo: boolean;
};

export type Refeicao = {
  id: string;
  pessoa_id: string;
  data: string;
  setor_id: string | null;
  valor: number;
};

// ── Máquinas (migration 0004) ──────────────────────────────────────────────

export type ControleMaquina = "horimetro" | "km" | "nenhum";

/** Como a máquina é cobrada da plantação (migration 0005). */
export const COBRANCAS = ["hora", "km", "hectare", "tonelada", "percentual"] as const;
export type Cobranca = (typeof COBRANCAS)[number];

export type Maquina = {
  id: string;
  nome: string;
  tipo: string | null;
  marca: string | null;
  modelo: string | null;
  ano: number | null;
  placa: string | null;
  identificacao: string | null;
  controle: ControleMaquina;
  leitura_inicial: number;
  cobranca: Cobranca;
  valor_hora: number; // valor de cada unidade da cobrança (hora, km, hectare, tonelada)
  percentual: number | null; // colheitadeira: a parte do que colhe (18)
  sacos_por_graneleiro: number | null;
  setor_id: string | null;
  observacoes: string | null;
  ativo: boolean;
};

export type MaquinaComLeitura = Maquina & { leitura_atual: number; ultimo_uso: string | null };

export type UsoMaquina = {
  id: string;
  maquina_id: string;
  data: string;
  setor_id: string | null;
  operador_id: string | null;
  operador_nome: string | null;
  leitura_inicial: number | null;
  leitura_final: number | null;
  quantidade: number; // horas, km, hectares, toneladas ou sacos colhidos
  valor_hora: number; // valor de cada unidade (colheitadeira: preço da saca × %)
  custo: number;
  descricao: string | null;
  cobranca: Cobranca;
  graneleiros: number | null;
  sacos_por_graneleiro: number | null;
  percentual: number | null;
  preco_saca: number | null;
};

export type DespesaMaquina = {
  id: string;
  maquina_id: string;
  data: string;
  categoria: string;
  descricao: string | null;
  valor: number;
  fornecedor: string | null;
  litros: number | null;
  leitura: number | null;
};

// ── Insumos (migration 0005) ───────────────────────────────────────────────

export const CATEGORIAS_INSUMO = ["semente", "adubo", "ureia", "defensivo", "combustivel", "outro"] as const;
export type CategoriaInsumo = (typeof CATEGORIAS_INSUMO)[number];

export type Insumo = {
  id: string;
  nome: string;
  categoria: CategoriaInsumo;
  unidade: string;
  observacoes: string | null;
  ativo: boolean;
};

/** Linha da view v_insumos: o saldo e o preço médio das compras. */
export type InsumoComSaldo = Insumo & { saldo: number; entrou: number; saiu: number; preco_medio: number };

export type MovimentoInsumo = {
  id: string;
  insumo_id: string;
  tipo: "entrada" | "saida";
  data: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  setor_id: string | null;
  maquina_id: string | null;
  fornecedor: string | null;
  descricao: string | null;
};

export type GastoPlantacao = {
  id: string;
  setor_id: string;
  data: string;
  categoria: string;
  descricao: string | null;
  valor: number;
  fornecedor: string | null;
};

// ── Serviço da máquina com horímetro (migration 0006) ──────────────────────

export type ServicoMaquina = {
  id: string;
  maquina_id: string;
  setor_id: string;
  operador_id: string | null;
  operador_nome: string | null;
  usuario_id: string | null;
  data: string;
  descricao: string | null;
  leitura_inicial: number;
  iniciado_em: string;
  leitura_final: number | null;
  finalizado_em: string | null;
  observacao_final: string | null;
  horas: number | null;
  uso_id: string | null;
};

export type PausaServico = {
  id: string;
  servico_id: string;
  numero: number;
  pausou_em: string;
  leitura_pausa: number;
  motivo: string | null;
  voltou_em: string | null;
  leitura_volta: number | null;
};
