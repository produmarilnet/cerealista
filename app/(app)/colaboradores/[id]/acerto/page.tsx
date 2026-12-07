import { notFound } from "next/navigation";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { contaAte } from "@/lib/acertos";
import { textoDiarias } from "@/lib/colaboradores";
import type { Colaborador } from "@/lib/types";
import { formatarData, formatarDinheiro, hoje, limitesDoMes, nomeDoMes } from "@/lib/utils";
import { Assistente, Passo } from "@/components/assistente";
import { NavegarMes, Voltar, dataDaUrl, mesDaUrl } from "@/components/navegar";
import { AreaTexto, Botao, Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { fazerAcerto } from "../../actions";

/**
 * O acerto: a conta do que se deve até uma data (CLT: o salário do mês) e o
 * pagamento. A conta aparece antes, para conferir; trocar a data refaz a conta.
 */
export default async function AcertoPage({ params, searchParams }: { params: { id: string }; searchParams: { ate?: string; mes?: string } }) {
  await exigirUsuario("pagarColaboradores");
  const [c] = await sql<Colaborador[]>`select * from colaboradores where id = ${params.id}`.catch(() => []);
  if (!c) notFound();

  const dia = hoje();
  const clt = c.tipo === "clt";
  const mes = mesDaUrl(searchParams.mes, dia);
  const ate = clt ? limitesDoMes(mes).fim : dataDaUrl(searchParams.ate, dia);
  const conta = await contaAte(c.id, ate);
  const salario = clt ? c.salario_mensal : 0;
  const [jaPago] = clt
    ? await sql<{ data: string }[]>`select data from colaborador_acertos where colaborador_id = ${c.id} and mes_referencia = ${`${mes}-01`}`
    : [];
  const devido = conta.total_diarias + conta.total_servicos + salario;
  const pagar = devido - conta.total_vales;

  return (
    <>
      <Voltar href={`/colaboradores/${c.id}`}>{c.nome}</Voltar>
      <Titulo>{clt ? "Pagar o mês" : "Fazer acerto"}</Titulo>

      <Cartao className="mb-4 max-w-xl">
        {clt ? (
          <div className="mb-3">
            <NavegarMes mes={mes} caminho={`/colaboradores/${c.id}/acerto`} />
          </div>
        ) : (
          <form className="mb-3 flex flex-wrap items-end gap-2">
            <Rotulo texto="Fechar a conta até o dia">
              <Campo name="ate" type="date" defaultValue={ate} max={dia} />
            </Rotulo>
            <Botao type="submit" variante="secundario">
              Refazer a conta
            </Botao>
          </form>
        )}
        <dl className="divide-y divide-stone-100 text-sm">
          {clt && <Linha rotulo={`Salário de ${nomeDoMes(mes)}`} valor={salario} />}
          <Linha rotulo={`Diárias${conta.qtd_diarias ? ` (${textoDiarias(conta.qtd_diarias)})` : ""}`} valor={conta.total_diarias} />
          {conta.total_servicos > 0 && <Linha rotulo="Serviços fechados" valor={conta.total_servicos} />}
          <Linha rotulo="Vales" valor={-conta.total_vales} />
          <div className="flex justify-between py-2 text-base font-semibold">
            <dt>{pagar < 0 ? "Ele fica devendo" : "A pagar"}</dt>
            <dd>{formatarDinheiro(Math.abs(pagar))}</dd>
          </div>
        </dl>
        {conta.azuis > 0 && (
          <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">
            {conta.azuis} {conta.azuis === 1 ? "diária azul" : "diárias azuis"} ainda a confirmar {conta.azuis === 1 ? "fica" : "ficam"} para o
            próximo acerto. Se ele trabalhou, confirme na ficha antes de pagar.
          </p>
        )}
        {pagar < 0 && (
          <p className="mt-2 text-sm text-red-700">Os vales passam do que ele tem a receber: o acerto fecha com ele devendo a diferença.</p>
        )}
      </Cartao>

      <Cartao className="max-w-xl">
        {jaPago ? (
          <p className="text-sm text-stone-600">
            O salário de {nomeDoMes(mes)} já foi pago em {formatarData(jaPago.data)}.
          </p>
        ) : devido === 0 && conta.total_vales === 0 ? (
          <p className="text-sm text-stone-600">Não há diária, serviço nem vale em aberto até {formatarData(ate)}.</p>
        ) : (
          <Assistente acao={fazerAcerto.bind(null, c.id)} textoBotao={`Pagar ${formatarDinheiro(Math.max(0, pagar))}`}>
            <input type="hidden" name="ate" value={ate} />
            <input type="hidden" name="mes" value={mes} />
            <Passo titulo="Pagamento">
              <input
                type="hidden"
                name="conta"
                value=""
                data-conferir="Conta"
                data-texto={clt ? `Salário de ${nomeDoMes(mes)}` : `Até ${formatarData(ate)}`}
              />
              <input type="hidden" name="total" value="" data-conferir="Valor pago" data-texto={formatarDinheiro(pagar)} />
              <Rotulo texto="Dia do pagamento">
                <Campo name="data" type="date" max={dia} defaultValue={dia} required />
              </Rotulo>
              <Rotulo texto="Observação (opcional)">
                <AreaTexto name="observacao" rows={2} placeholder="Ex.: pago no PIX" />
              </Rotulo>
            </Passo>
          </Assistente>
        )}
      </Cartao>
    </>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="flex justify-between py-2">
      <dt className="text-stone-600">{rotulo}</dt>
      <dd className={valor < 0 ? "text-red-700" : ""}>{valor < 0 ? `− ${formatarDinheiro(-valor)}` : formatarDinheiro(valor)}</dd>
    </div>
  );
}
