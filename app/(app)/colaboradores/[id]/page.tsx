import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, HandCoins, Pencil, Receipt, Wallet } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import {
  CLASSE_COR_DIA,
  LEGENDA_COR_DIA,
  NOME_TIPO,
  corDoDia,
  semanasDoMes,
  textoDiarias,
} from "@/lib/colaboradores";
import { listarSetores, nomesDosSetores } from "@/lib/setores";
import type { Acerto, ColaboradorComSaldo, DiaTrabalhado, ServicoFechado, Vale } from "@/lib/types";
import { cn, dataLonga, formatarData, formatarDinheiro, hoje, limitesDoMes, nomeDoMes } from "@/lib/utils";
import { ConfirmarDiaria } from "@/components/confirmar-diaria";
import { BotaoAcao } from "@/components/formulario";
import { NavegarMes, Voltar, mesDaUrl } from "@/components/navegar";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { ativarColaborador, excluirDia, excluirServico, excluirVale } from "../actions";

const SEMANA = ["D", "S", "T", "Q", "Q", "S", "S"];

export default async function FichaColaboradorPage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { mes?: string };
}) {
  const eu = await exigirUsuario("verColaboradores");
  const [c] = await sql<ColaboradorComSaldo[]>`select * from v_colaboradores where id = ${params.id}`.catch(() => []);
  if (!c) notFound();

  const dia = hoje();
  const mes = mesDaUrl(searchParams.mes, dia);
  const { inicio, fim } = limitesDoMes(mes);
  const verDinheiro = pode(eu.papel, "pagarColaboradores");
  const lancar = pode(eu.papel, "lancarDiarias") && c.ativo && c.tipo !== "clt";

  const [dias, azuis, vales, servicos, acertos, setores] = await Promise.all([
    sql<DiaTrabalhado[]>`select * from colaborador_dias where colaborador_id = ${c.id} and data between ${inicio} and ${fim} order by data`,
    sql<DiaTrabalhado[]>`select * from colaborador_dias where colaborador_id = ${c.id} and a_confirmar and acerto_id is null order by data`,
    sql<Vale[]>`select * from colaborador_vales where colaborador_id = ${c.id} and acerto_id is null order by data`,
    sql<ServicoFechado[]>`select * from colaborador_servicos where colaborador_id = ${c.id} and acerto_id is null order by data`,
    sql<Acerto[]>`select * from colaborador_acertos where colaborador_id = ${c.id} order by data desc, criado_em desc limit 12`,
    listarSetores(),
  ]);
  const nomeSetor = nomesDosSetores(setores);
  const porData = new Map(dias.map((d) => [d.data, d]));
  const qtdMes = dias.reduce((s, d) => s + (d.meia ? 0.5 : 1), 0);

  return (
    <>
      <Voltar href="/colaboradores">Colaboradores</Voltar>
      <Titulo
        acao={
          pode(eu.papel, "gerenciarColaboradores") && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/colaboradores/${c.id}/editar`} className={classeBotao("secundario")}>
                <Pencil className="h-4 w-4" />
                Corrigir cadastro
              </Link>
              <BotaoAcao
                acao={ativarColaborador.bind(null, c.id, !c.ativo)}
                variante="fantasma"
                confirmar={c.ativo ? `Desligar ${c.nome}? Sai da equipe e da lista da comida, sem perder o histórico.` : undefined}
              >
                {c.ativo ? "Desligar" : "Trazer de volta"}
              </BotaoAcao>
            </div>
          )
        }
      >
        {c.nome}
      </Titulo>

      <p className="-mt-2 mb-4 flex flex-wrap items-center gap-2 text-sm text-stone-500">
        {!c.ativo && <Etiqueta cor="cinza">Desligado</Etiqueta>}
        <span>
          {[
            c.apelido && `"${c.apelido}"`,
            NOME_TIPO[c.tipo],
            c.funcao,
            c.setor_id && nomeSetor.get(c.setor_id),
            c.telefone,
            verDinheiro && c.tipo === "clt" && `salário ${formatarDinheiro(c.salario_mensal)}`,
            verDinheiro && c.valor_diaria > 0 && `diária ${formatarDinheiro(c.valor_diaria)}`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {verDinheiro && c.chave_pix && <span className="w-full">PIX: <strong className="select-all text-stone-700">{c.chave_pix}</strong></span>}
      </p>

      {verDinheiro && (
        <Cartao className="mb-4">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <Numero rotulo="Diárias em aberto" valor={formatarDinheiro(c.diarias_pendentes)} detalhe={c.dias_pendentes ? textoDiarias(c.dias_pendentes) : undefined} />
            <Numero rotulo="Serviços em aberto" valor={formatarDinheiro(c.servicos_pendentes)} />
            <Numero rotulo="Vales" valor={formatarDinheiro(c.vales_pendentes)} />
            <Numero
              rotulo={c.saldo < 0 ? "Ele deve" : c.tipo === "clt" ? "Saldo (sem o salário)" : "Saldo a receber"}
              valor={formatarDinheiro(Math.abs(c.saldo))}
              forte
            />
          </dl>
          {c.ativo && (
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/colaboradores/${c.id}/acerto`} className={classeBotao()}>
                <HandCoins className="h-4 w-4" />
                {c.tipo === "clt" ? "Pagar o mês" : "Fazer acerto"}
              </Link>
              <Link href={`/colaboradores/${c.id}/vale`} className={classeBotao("secundario")}>
                <Wallet className="h-4 w-4" />
                Lançar vale
              </Link>
              <Link href={`/colaboradores/${c.id}/servico`} className={classeBotao("secundario")}>
                <Receipt className="h-4 w-4" />
                Serviço fechado
              </Link>
            </div>
          )}
        </Cartao>
      )}

      {azuis.length > 0 && (
        <Cartao className="mb-4 border-sky-200 bg-sky-50">
          <h2 className="mb-2 font-semibold text-sky-900">Diárias a confirmar</h2>
          <p className="mb-3 text-sm text-sky-800">Vieram da comida marcada. Ele trabalhou o dia todo ou meia diária?</p>
          <ul className="flex flex-col gap-3">
            {azuis.map((d) => (
              <li key={d.id} className="flex flex-col gap-1.5">
                <span className="text-sm font-medium">
                  {dataLonga(d.data)}
                  {d.setor_id && <span className="font-normal text-stone-600"> · {nomeSetor.get(d.setor_id)}</span>}
                </span>
                {pode(eu.papel, "lancarDiarias") && <ConfirmarDiaria diaId={d.id} />}
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {c.tipo !== "clt" && (
        <Cartao className="mb-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <NavegarMes mes={mes} caminho={`/colaboradores/${c.id}`} />
            {lancar && (
              <Link href={`/colaboradores/${c.id}/dia`} className={classeBotao("secundario")}>
                <CalendarPlus className="h-4 w-4" />
                Lançar dia
              </Link>
            )}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-stone-500">
            {SEMANA.map((s, i) => (
              <div key={i}>{s}</div>
            ))}
          </div>
          <div className="mt-1 flex flex-col gap-1">
            {semanasDoMes(mes).map((semana, i) => (
              <div key={i} className="grid grid-cols-7 gap-1">
                {semana.map((data, j) => {
                  if (!data) return <div key={j} />;
                  const d = porData.get(data);
                  const classe = cn(
                    "flex h-10 items-center justify-center rounded-lg text-sm",
                    d ? CLASSE_COR_DIA[corDoDia(d)] : "bg-stone-50 text-stone-600",
                    data === dia && "ring-2 ring-marca-500",
                  );
                  const numero = Number(data.slice(8));
                  // dia acertado não se mexe; o resto abre o lançamento já com a data
                  return lancar && !d?.acerto_id ? (
                    <Link key={j} href={`/colaboradores/${c.id}/dia?data=${data}`} className={classe}>
                      {numero}
                    </Link>
                  ) : (
                    <div key={j} className={classe}>
                      {numero}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-stone-600">
            {(Object.keys(LEGENDA_COR_DIA) as (keyof typeof LEGENDA_COR_DIA)[]).map((cor) => (
              <span key={cor} className="flex items-center gap-1">
                <span className={cn("inline-block h-3 w-3 rounded", CLASSE_COR_DIA[cor])} />
                {LEGENDA_COR_DIA[cor]}
              </span>
            ))}
          </div>

          <h3 className="mb-1 mt-4 text-sm font-semibold">
            {nomeDoMes(mes)}: {qtdMes ? textoDiarias(qtdMes) : "nenhum dia lançado"}
          </h3>
          {dias.length > 0 && (
            <ul className="divide-y divide-stone-100 text-sm">
              {dias.map((d) => (
                <li key={d.id} className="flex items-start gap-2 py-2">
                  <span className={cn("mt-1 inline-block h-3 w-3 shrink-0 rounded", CLASSE_COR_DIA[corDoDia(d)])} />
                  <div className="min-w-0 flex-1">
                    <div>
                      {dataLonga(d.data)}
                      {d.meia && " · meia"}
                      {d.setor_id && <span className="text-stone-500"> · {nomeSetor.get(d.setor_id)}</span>}
                      {verDinheiro && <span className="text-stone-500"> · {formatarDinheiro(d.valor)}</span>}
                    </div>
                    {d.descricao && <div className="text-stone-600">{d.descricao}</div>}
                    {d.origem === "alimentacao" && <div className="text-xs text-stone-400">veio da comida</div>}
                  </div>
                  {pode(eu.papel, "lancarDiarias") && !d.acerto_id && (
                    <BotaoAcao acao={excluirDia.bind(null, c.id, d.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar={`Apagar o dia ${formatarData(d.data)}?`}>
                      Apagar
                    </BotaoAcao>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      )}

      {verDinheiro && (servicos.length > 0 || vales.length > 0) && (
        <Cartao className="mb-4">
          <h2 className="mb-2 font-semibold">Em aberto para o próximo acerto</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {servicos.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  Serviço · {formatarData(s.data)} · {s.descricao}
                  {s.setor_id && <span className="text-stone-500"> · {nomeSetor.get(s.setor_id)}</span>}
                </div>
                <span className="font-medium text-green-800">+ {formatarDinheiro(s.valor)}</span>
                <BotaoAcao acao={excluirServico.bind(null, c.id, s.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse serviço?">
                  Apagar
                </BotaoAcao>
              </li>
            ))}
            {vales.map((v) => (
              <li key={v.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  Vale · {formatarData(v.data)}
                  {v.observacao && <span className="text-stone-500"> · {v.observacao}</span>}
                </div>
                <span className="font-medium text-red-700">− {formatarDinheiro(v.valor)}</span>
                <BotaoAcao acao={excluirVale.bind(null, c.id, v.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse vale?">
                  Apagar
                </BotaoAcao>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {verDinheiro && acertos.length > 0 && (
        <Cartao>
          <h2 className="mb-2 font-semibold">Acertos</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {acertos.map((a) => (
              <li key={a.id}>
                <Link href={`/colaboradores/${c.id}/acertos/${a.id}`} className="flex items-center gap-2 py-2 hover:bg-stone-50">
                  <span className="flex-1">
                    {formatarData(a.data)}
                    <span className="text-stone-500">
                      {a.mes_referencia ? ` · salário de ${nomeDoMes(a.mes_referencia.slice(0, 7))}` : ` · até ${formatarData(a.ate)}`}
                    </span>
                  </span>
                  <span className="font-medium">{formatarDinheiro(a.valor_pago)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}

function Numero({ rotulo, valor, detalhe, forte }: { rotulo: string; valor: string; detalhe?: string; forte?: boolean }) {
  return (
    <div className={cn("rounded-lg px-3 py-2", forte ? "bg-marca-50" : "bg-stone-50")}>
      <dt className="text-xs text-stone-500">{rotulo}</dt>
      <dd className={cn("font-semibold", forte && "text-lg text-marca-800")}>{valor}</dd>
      {detalhe && <dd className="text-xs text-stone-500">{detalhe}</dd>}
    </div>
  );
}
