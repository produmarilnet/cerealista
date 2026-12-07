import "server-only";
import { sql } from "./db";

/** O que entra no acerto até uma data: é a conta que a tela mostra antes de pagar. */
export type ContaDoAcerto = {
  qtd_diarias: number;
  total_diarias: number;
  total_servicos: number;
  total_vales: number;
  azuis: number; // diárias da comida ainda a confirmar: ficam para o próximo acerto
};

export async function contaAte(colaboradorId: string, ate: string): Promise<ContaDoAcerto> {
  const [c] = await sql<ContaDoAcerto[]>`
    select
      coalesce((select sum(case when meia then 0.5 else 1 end) from colaborador_dias
        where colaborador_id = ${colaboradorId} and acerto_id is null and not a_confirmar and data <= ${ate}), 0)::float as qtd_diarias,
      coalesce((select sum(valor) from colaborador_dias
        where colaborador_id = ${colaboradorId} and acerto_id is null and not a_confirmar and data <= ${ate}), 0) as total_diarias,
      coalesce((select sum(valor) from colaborador_servicos
        where colaborador_id = ${colaboradorId} and acerto_id is null and data <= ${ate}), 0) as total_servicos,
      coalesce((select sum(valor) from colaborador_vales
        where colaborador_id = ${colaboradorId} and acerto_id is null and data <= ${ate}), 0) as total_vales,
      (select count(*) from colaborador_dias
        where colaborador_id = ${colaboradorId} and acerto_id is null and a_confirmar and data <= ${ate})::int as azuis`;
  return c;
}
