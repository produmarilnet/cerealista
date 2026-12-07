import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { textoDiarias } from "@/lib/colaboradores";
import { listarSetores, nomesDosSetores } from "@/lib/setores";
import type { Acerto, Colaborador, DiaTrabalhado, ServicoFechado, Vale } from "@/lib/types";
import { formatarData, formatarDinheiro, nomeDoMes } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { BotaoImprimir } from "@/components/imprimir";
import { Marca } from "@/components/marca";
import { Voltar } from "@/components/navegar";
import { Cartao, classeBotao } from "@/components/ui";
import { desfazerAcerto } from "../../../actions";

/** O recibo do acerto: o que foi pago e de quê. Imprime numa folha e vai pelo WhatsApp. */
export default async function ReciboPage({ params }: { params: { id: string; aid: string } }) {
  await exigirUsuario("pagarColaboradores");
  const [a] = await sql<Acerto[]>`select * from colaborador_acertos where id = ${params.aid} and colaborador_id = ${params.id}`.catch(() => []);
  if (!a) notFound();
  const [[c], dias, vales, servicos, setores] = await Promise.all([
    sql<Colaborador[]>`select * from colaboradores where id = ${a.colaborador_id}`,
    sql<DiaTrabalhado[]>`select * from colaborador_dias where acerto_id = ${a.id} order by data`,
    sql<Vale[]>`select * from colaborador_vales where acerto_id = ${a.id} order by data`,
    sql<ServicoFechado[]>`select * from colaborador_servicos where acerto_id = ${a.id} order by data`,
    listarSetores(),
  ]);
  const nomeSetor = nomesDosSetores(setores);
  const referencia = a.mes_referencia ? `salário de ${nomeDoMes(a.mes_referencia.slice(0, 7))}` : `até ${formatarData(a.ate)}`;

  const recado = [
    `*Acerto — ${c.nome}*`,
    `Pago em ${formatarData(a.data)} (${referencia})`,
    a.total_salario > 0 ? `Salário: ${formatarDinheiro(a.total_salario)}` : null,
    a.qtd_diarias > 0 ? `Diárias: ${textoDiarias(a.qtd_diarias)} = ${formatarDinheiro(a.total_diarias)}` : null,
    a.total_servicos > 0 ? `Serviços: ${formatarDinheiro(a.total_servicos)}` : null,
    a.total_vales > 0 ? `Vales: − ${formatarDinheiro(a.total_vales)}` : null,
    `*Total pago: ${formatarDinheiro(a.valor_pago)}*`,
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <>
      <div className="print:hidden">
        <Voltar href={`/colaboradores/${c.id}`}>{c.nome}</Voltar>
        <div className="mb-4 flex flex-wrap gap-2">
          <BotaoImprimir texto="Imprimir recibo" />
          <a href={`https://wa.me/?text=${encodeURIComponent(recado)}`} target="_blank" rel="noreferrer" className={classeBotao("secundario")}>
            <MessageCircle className="h-4 w-4" />
            Mandar no WhatsApp
          </a>
          <BotaoAcao
            acao={desfazerAcerto.bind(null, c.id, a.id)}
            variante="fantasma"
            confirmar="Desfazer este acerto? As diárias, os serviços e os vales voltam a ficar em aberto."
          >
            Desfazer acerto
          </BotaoAcao>
        </div>
      </div>

      <Cartao className="max-w-2xl print:border-0 print:shadow-none">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-stone-200 pb-3">
          <Marca />
          <div className="text-right text-sm">
            <div className="font-semibold">Recibo de pagamento</div>
            <div className="text-stone-500">{formatarData(a.data)}</div>
          </div>
        </div>
        <p className="mb-3 text-sm">
          <strong>{c.nome}</strong>
          {c.cpf && ` · CPF ${c.cpf}`} — {referencia}
        </p>

        <table className="mb-3 w-full text-sm">
          <tbody className="divide-y divide-stone-100">
            {a.total_salario > 0 && <LinhaRecibo rotulo="Salário" valor={a.total_salario} />}
            {a.qtd_diarias > 0 && <LinhaRecibo rotulo={`Diárias (${textoDiarias(a.qtd_diarias)})`} valor={a.total_diarias} />}
            {a.total_servicos > 0 && <LinhaRecibo rotulo="Serviços fechados" valor={a.total_servicos} />}
            {a.total_vales > 0 && <LinhaRecibo rotulo="Vales descontados" valor={-a.total_vales} />}
            <tr className="font-semibold">
              <td className="py-2">Total pago</td>
              <td className="py-2 text-right">{formatarDinheiro(a.valor_pago)}</td>
            </tr>
          </tbody>
        </table>

        {dias.length > 0 && (
          <div className="mb-3 text-xs text-stone-600">
            <div className="mb-1 font-semibold text-stone-700">Dias pagos</div>
            {dias
              .map((d) => `${formatarData(d.data).slice(0, 5)}${d.meia ? " (meia)" : ""}${d.setor_id ? ` ${nomeSetor.get(d.setor_id)}` : ""}`)
              .join(" · ")}
          </div>
        )}
        {servicos.length > 0 && (
          <div className="mb-3 text-xs text-stone-600">
            <div className="mb-1 font-semibold text-stone-700">Serviços</div>
            {servicos.map((s) => (
              <div key={s.id}>
                {formatarData(s.data)} · {s.descricao} · {formatarDinheiro(s.valor)}
              </div>
            ))}
          </div>
        )}
        {vales.length > 0 && (
          <div className="mb-3 text-xs text-stone-600">
            <div className="mb-1 font-semibold text-stone-700">Vales</div>
            {vales.map((v) => `${formatarData(v.data)} ${formatarDinheiro(v.valor)}`).join(" · ")}
          </div>
        )}
        {a.observacao && <p className="mb-3 text-sm text-stone-600">{a.observacao}</p>}

        <div className="mt-12 grid grid-cols-1 gap-8 text-center text-xs text-stone-500 sm:grid-cols-2">
          <div className="border-t border-stone-400 pt-1">{c.nome}</div>
          <div className="border-t border-stone-400 pt-1">Cerealista</div>
        </div>
      </Cartao>
    </>
  );
}

function LinhaRecibo({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <tr>
      <td className="py-2 text-stone-600">{rotulo}</td>
      <td className={valor < 0 ? "py-2 text-right text-red-700" : "py-2 text-right"}>
        {valor < 0 ? `− ${formatarDinheiro(-valor)}` : formatarDinheiro(valor)}
      </td>
    </tr>
  );
}
