import Link from "next/link";
import { notFound } from "next/navigation";
import { Fuel, Pencil, Timer } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { NOME_CONTROLE, textoCobranca, textoColheita, textoLeitura, textoQuantidade, unidadeCobranca } from "@/lib/maquinas";
import { listarSetores, nomesDosSetores } from "@/lib/setores";
import type { DespesaMaquina, MaquinaComLeitura, UsoMaquina } from "@/lib/types";
import { formatarData, formatarDinheiro, formatarNumero, hoje, limitesDoMes } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { NavegarMes, Voltar, mesDaUrl } from "@/components/navegar";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { ativarMaquina, excluirDespesa, excluirUso } from "../actions";

export default async function FichaMaquinaPage({ params, searchParams }: { params: { id: string }; searchParams: { mes?: string } }) {
  const eu = await exigirUsuario("verMaquinas");
  const [m] = await sql<MaquinaComLeitura[]>`select * from v_maquinas where id = ${params.id}`.catch(() => []);
  if (!m) notFound();
  const mes = mesDaUrl(searchParams.mes, hoje());
  const { inicio, fim } = limitesDoMes(mes);
  const verGasto = pode(eu.papel, "gerenciarMaquinas");

  const [usos, despesas, setores, [emServico]] = await Promise.all([
    sql<UsoMaquina[]>`select * from maquina_usos where maquina_id = ${m.id} and data between ${inicio} and ${fim} order by data desc, criado_em desc`,
    verGasto
      ? sql<DespesaMaquina[]>`select * from maquina_despesas where maquina_id = ${m.id} and data between ${inicio} and ${fim} order by data desc, criado_em desc`
      : Promise.resolve([] as DespesaMaquina[]),
    listarSetores(),
    sql<{ operador_nome: string | null; setor: string; pausado: boolean }[]>`
      select s.operador_nome, t.nome as setor,
             exists (select 1 from maquina_servico_pausas p where p.servico_id = s.id and p.voltou_em is null) as pausado
      from maquina_servicos s join setores t on t.id = s.setor_id
      where s.maquina_id = ${m.id} and s.finalizado_em is null`,
  ]);
  const nomeSetor = nomesDosSetores(setores);
  const un = unidadeCobranca(m.cobranca);

  const horas = usos.reduce((s, u) => s + u.quantidade, 0);
  const custoHoras = usos.reduce((s, u) => s + u.custo, 0);
  const gastos = despesas.reduce((s, d) => s + d.valor, 0);
  const litros = despesas.reduce((s, d) => s + (d.litros ?? 0), 0);
  const porSetor = new Map<string, { q: number; custo: number }>();
  for (const u of usos) {
    const nome = (u.setor_id && nomeSetor.get(u.setor_id)) || "SEM PLANTAÇÃO";
    const atual = porSetor.get(nome) ?? { q: 0, custo: 0 };
    porSetor.set(nome, { q: atual.q + u.quantidade, custo: atual.custo + u.custo });
  }

  return (
    <>
      <Voltar href="/maquinas">Máquinas</Voltar>
      <Titulo
        acao={
          verGasto && (
            <div className="flex flex-wrap gap-2">
              <Link href={`/maquinas/${m.id}/editar`} className={classeBotao("secundario")}>
                <Pencil className="h-4 w-4" />
                Corrigir cadastro
              </Link>
              <BotaoAcao
                acao={ativarMaquina.bind(null, m.id, !m.ativo)}
                variante="fantasma"
                confirmar={m.ativo ? `Tirar ${m.nome} de uso? O histórico continua.` : undefined}
              >
                {m.ativo ? "Tirar de uso" : "Voltar ao uso"}
              </BotaoAcao>
            </div>
          )
        }
      >
        {m.nome}
      </Titulo>
      <p className="-mt-2 mb-4 flex flex-wrap items-center gap-2 text-sm text-stone-500">
        {!m.ativo && <Etiqueta cor="cinza">Fora de uso</Etiqueta>}
        <span>
          {[
            m.tipo,
            [m.marca, m.modelo].filter(Boolean).join(" "),
            m.ano,
            m.placa,
            m.identificacao,
            NOME_CONTROLE[m.controle],
            m.setor_id && nomeSetor.get(m.setor_id),
            verGasto && textoCobranca(m),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </p>

      {emServico && (
        <Link href="/servicos" className="mb-4 block rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800 hover:bg-green-100">
          {emServico.pausado ? "Pausada" : "Trabalhando agora"} em <strong>{emServico.setor}</strong>
          {emServico.operador_nome && ` com ${emServico.operador_nome}`} · ver o serviço
        </Link>
      )}

      {m.controle !== "nenhum" && (
        <Cartao className="mb-4">
          <div className="text-xs text-stone-500">{m.controle === "km" ? "Hodômetro agora" : "Horímetro agora"}</div>
          <div className="text-2xl font-semibold">{textoLeitura(m.leitura_atual, m.controle)}</div>
        </Cartao>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <NavegarMes mes={mes} caminho={`/maquinas/${m.id}`} />
        {m.ativo && (
          <div className="flex flex-wrap gap-2">
            {pode(eu.papel, "lancarUsoMaquina") && (
              <Link href={`/maquinas/${m.id}/uso`} className={classeBotao()}>
                <Timer className="h-4 w-4" />
                {m.cobranca === "percentual" ? "Lançar colheita" : "Lançar uso"}
              </Link>
            )}
            {verGasto && (
              <Link href={`/maquinas/${m.id}/despesa`} className={classeBotao("secundario")}>
                <Fuel className="h-4 w-4" />
                Lançar gasto
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Numero rotulo={m.cobranca === "percentual" ? "Colheu" : "Trabalhou"} valor={textoQuantidade(horas, m.cobranca)} />
        {verGasto && <Numero rotulo="Custo para as plantações" valor={formatarDinheiro(custoHoras)} />}
        {verGasto && <Numero rotulo="Gastos do mês" valor={formatarDinheiro(gastos)} />}
        {verGasto && litros > 0 && (
          <Numero rotulo="Combustível" valor={`${formatarNumero(litros)} L`} detalhe={horas > 0 && (m.cobranca === "hora" || m.cobranca === "km") ? `${formatarNumero(litros / horas, 2)} L por ${un}` : undefined} />
        )}
      </div>

      {porSetor.size > 0 && (
        <Cartao className="mb-4">
          <h2 className="mb-2 font-semibold">Por plantação</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {Array.from(porSetor.entries()).map(([nome, v]) => (
              <li key={nome} className="flex gap-3 py-2">
                <span className="flex-1">{nome}</span>
                <span className="text-stone-600">{textoQuantidade(v.q, m.cobranca)}</span>
                {verGasto && <span className="w-24 text-right">{formatarDinheiro(v.custo)}</span>}
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      <Cartao className="mb-4">
        <h2 className="mb-2 font-semibold">Uso no mês</h2>
        {usos.length === 0 ? (
          <p className="text-sm text-stone-500">Nenhum uso lançado neste mês.</p>
        ) : (
          <ul className="divide-y divide-stone-100 text-sm">
            {usos.map((u) => (
              <li key={u.id} className="flex items-start gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <div>
                    {formatarData(u.data)} · <strong>{textoQuantidade(u.quantidade, u.cobranca)}</strong>
                    {u.setor_id && <span className="text-stone-500"> · {nomeSetor.get(u.setor_id)}</span>}
                    {u.operador_nome && <span className="text-stone-500"> · {u.operador_nome}</span>}
                  </div>
                  {u.leitura_final !== null && u.leitura_inicial !== null && (
                    <div className="text-xs text-stone-500">
                      {textoLeitura(u.leitura_inicial, m.controle)} → {textoLeitura(u.leitura_final, m.controle)}
                    </div>
                  )}
                  {u.cobranca === "percentual" && <div className="text-xs text-stone-500">{textoColheita(u)}</div>}
                  {u.descricao && <div className="text-stone-600">{u.descricao}</div>}
                </div>
                {verGasto && <span className="font-medium">{formatarDinheiro(u.custo)}</span>}
                {pode(eu.papel, "lancarUsoMaquina") && (
                  <BotaoAcao acao={excluirUso.bind(null, m.id, u.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse uso?">
                    Apagar
                  </BotaoAcao>
                )}
              </li>
            ))}
          </ul>
        )}
      </Cartao>

      {verGasto && (
        <Cartao>
          <h2 className="mb-2 font-semibold">Gastos no mês</h2>
          {despesas.length === 0 ? (
            <p className="text-sm text-stone-500">Nenhum gasto lançado neste mês.</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-sm">
              {despesas.map((d) => (
                <li key={d.id} className="flex items-start gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <div>
                      {formatarData(d.data)} · {d.categoria}
                      {d.fornecedor && <span className="text-stone-500"> · {d.fornecedor}</span>}
                    </div>
                    {(d.litros || d.leitura) && (
                      <div className="text-xs text-stone-500">
                        {[d.litros && `${formatarNumero(d.litros)} L`, d.leitura && textoLeitura(d.leitura, m.controle)].filter(Boolean).join(" · ")}
                      </div>
                    )}
                    {d.descricao && <div className="text-stone-600">{d.descricao}</div>}
                  </div>
                  <span className="font-medium">{formatarDinheiro(d.valor)}</span>
                  <BotaoAcao acao={excluirDespesa.bind(null, m.id, d.id)} variante="fantasma" className="h-8 px-2 text-xs" confirmar="Apagar esse gasto?">
                    Apagar
                  </BotaoAcao>
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      )}
    </>
  );
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <div className="text-xs text-stone-500">{rotulo}</div>
      <div className="font-semibold">{valor}</div>
      {detalhe && <div className="text-xs text-stone-500">{detalhe}</div>}
    </div>
  );
}
