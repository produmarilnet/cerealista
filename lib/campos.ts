import { z } from "zod";
import { lerDinheiro, lerNumero } from "./utils";

// Peças de validação usadas pelas server actions.

/** Texto opcional: vazio vira null. */
export const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "Texto grande demais.")
    .transform((v) => v || null);

/** Texto opcional em CAIXA ALTA (nomes, funções, fornecedores), como no PRODUMAR. */
export const opcionalMaiusculo = (max: number) => opcional(max).transform((v) => v?.toUpperCase() ?? null);

export const data = (mensagem: string) =>
  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, mensagem).refine((v) => !Number.isNaN(Date.parse(v)), mensagem);

/** "1.234,56" → 1234.56; vazio → 0. */
export const dinheiro = (mensagem = "Valor inválido.") =>
  z
    .string()
    .trim()
    .transform((t) => (t ? lerDinheiro(t) : 0))
    .refine((v) => Number.isFinite(v) && v >= 0, mensagem);

/** Dinheiro que precisa ser maior que zero. */
export const dinheiroPositivo = (mensagem: string) =>
  z
    .string()
    .trim()
    .transform((t) => lerDinheiro(t))
    .refine((v) => Number.isFinite(v) && v > 0, mensagem);

/** Número opcional (horas, km, litros): vazio → null. */
export const numeroOpcional = (mensagem: string) =>
  z
    .string()
    .trim()
    .transform((t) => (t ? lerNumero(t) : null))
    .refine((v) => v === null || (Number.isFinite(v) && v >= 0), mensagem);

/** id escolhido numa lista; vazio → null. */
export const idOpcional = z
  .string()
  .trim()
  .transform((v) => v || null)
  .pipe(z.string().uuid("Escolha da lista.").nullable());

/** Lê do FormData só as chaves do esquema (o que faltar vira ""). */
export function lerFormulario<T extends z.ZodRawShape>(esquema: z.ZodObject<T>, dados: FormData) {
  return esquema.safeParse(
    Object.fromEntries(Object.keys(esquema.shape).map((k) => [k, String(dados.get(k) ?? "")])),
  );
}
