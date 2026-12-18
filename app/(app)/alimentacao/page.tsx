import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, UserPlus } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { listarSetores } from "@/lib/setores";
import { cn, dataLonga, formatarData, formatarDinheiro, hoje, limitesDoMes, somarDias } from "@/lib/utils";
import { EscolherData } from "@/components/escolher-data";
import { BotaoAcao } from "@/components/formulario";
import { NavegarMes, dataDaUrl, mesDaUrl, Voltar } from "@/components/navegar";
import { Aviso, Cartao, Titulo, classeBotao } from "@/components/ui";
import { trazerColaboradores } from "./actions";
import { DiaDaComida, type DiariaDoDia, type PessoaDoDia } from "./dia-da-comida";

export default async function AlimentacaoPage({
  searchParams,
}: {
  searchParams: { aba?: string; data?: string; mes?: string; ligou?: string };
}) {
  const eu = await exigirUsuario("verAlimentacao");
  const dia = hoje();
  const aba = searchParams.aba === "mes" ? "mes" : "dia";
  const data = dataDaUrl(searchParams.data, dia);
  const mes = mesDaUrl(searchParams.mes ?? data.slice(0, 7), dia);
  const [{ valor_refeicao }] = await sql<{ valor_refeicao: number }[]>`select valor_refeicao from alimentacao_config where id = 1`;
  const ligou = Number(searchParams.ligou) || 0;

  return (
    <>
      <Voltar href="/">Início</Voltar>
      <Titulo
        acao={
          // "Colaborador" faz a ficha de verdade (aparece em Colaboradores e já entra na lista
          // da comida); quem só vem comer (motorista, visita) entra por "Só come".
          // O encarregado não cadastra ficha: para ele o botão põe só na lista da comida.
          pode(eu.papel, "gerenciarColaboradores") ? (
            <div className="flex flex-wrap gap-2">
              <Link href="/alimentacao/pessoas/nova" className={classeBotao("secundario")}>
                Só come
              </Link>
              <Link href="/colaboradores/novo?de=alimentacao" className={classeBotao("azul")}>
                <Plus className="h-4 w-4" />
                Colaborador
              </Link>
            </div>
          ) : (
            pode(eu.papel, "marcarAlimentacao") && (
              <Link href="/alimentacao/pessoas/nova" className={classeBotao("azul")}>
                <Plus className="h-4 w-4" />
                Colaborador
              </Link>
            )
          )
        }
      >
        Presença e comida
      </Titulo>

      <div className="mb-4 flex gap-1 rounded-xl bg-stone-100 p-1 text-sm">
        {(
          [
            ["dia", "Dia", `/alimentacao?data=${data}`],
            ["mes", "Mês", `/alimentacao?aba=mes&mes=${mes}`],
          ] as const
        ).map(([valor, texto, href]) => (
          <Link
            key={valor}
            href={href}
            className={cn("flex-1 rounded-lg py-2 text-center", aba === valor ? "bg-white font-semibold shadow-sm" : "text-stone-600")}
          >
            {texto}
          </Link>
        ))}
      </div>

      {ligou > 0 && (
        <div className="mb-3">
          <Aviso tipo="ok">
            Ligado à ficha: {ligou} {ligou === 1 ? "diária azul entrou" : "diárias azuis entraram"} da comida dos últimos 7 dias.
          </Aviso>
        </div>
      )}

      {aba === "dia" ? <AbaDia data={data} hoje={dia} valor={valor_refeicao} papel={eu.papel} /> : <AbaMes mes={mes} />}

      {pode(eu.papel, "valorRefeicao") && (
        <p className="mt-6 text-sm text-stone-500">
          Valor da quentinha: <strong>{formatarDinheiro(valor_refeicao)}</strong> ·{" "}
          <Link href="/alimentacao/valor" className="text-marca-700 underline">
            mudar
          </Link>
        </p>
      )}
    </>
  );
}

async function AbaDia({ data, hoje, valor, papel }: { data: string; hoje: string; valor: number; papel: Parameters<typeof pode>[0] }) {
  const [pessoas, refeicoes, diarias, ultimos, setores, arquivados, semLista] = await Promise.all([
    sql<(PessoaDoDia & { colaborador_id: string | null })[]>`
      select p.id, p.nome, p.observacao, p.colaborador_id, c.nome as colaborador
      from alimentacao_pessoas p left join colaboradores c on c.id = p.colaborador_id
      where p.ativo or exists (select 1 from alimentacao_refeicoes r where r.pessoa_id = p.id and r.data = ${data})
      order by p.nome`,
    sql<{ pessoa_id: string; setor_id: string | null }[]>`
      select r.pessoa_id, r.setor_id from alimentacao_refeicoes r where r.data = ${data}`,
    sql<(DiariaDoDia & { pessoa_id: string })[]>`
      select p.id as pessoa_id, d.id, d.a_confirmar, d.meia, d.acerto_id is not null as acertada
      from alimentacao_pessoas p join colaborador_dias d on d.colaborador_id = p.colaborador_id and d.data = ${data}`,
    sql<{ pessoa_id: string; setor_id: string }[]>`
      select p.id as pessoa_id, coalesce(
        (select r.setor_id from alimentacao_refeicoes r
          where r.pessoa_id = p.id and r.data < ${data} and r.setor_id is not null order by r.data desc limit 1),
        c.setor_id) as setor_id
      from alimentacao_pessoas p left join colaboradores c on c.id = p.colaborador_id
      where p.ativo`,
    listarSetores(),
    sql<{ id: string; nome: string }[]>`select id, nome from alimentacao_pessoas where not ativo order by nome`,
    sql<{ n: number }[]>`
      select count(*)::int as n from colaboradores c
      where c.ativo and not exists (select 1 from alimentacao_pessoas p where p.colaborador_id = c.id)`,
  ]);

  // quem comeu nesse dia e foi arquivado depois continua aparecendo (para poder desmarcar): ver a consulta
  const marcadas = Object.fromEntries(refeicoes.map((r) => [r.pessoa_id, r.setor_id]));
  const podeMarcar = pode(papel, "marcarAlimentacao");

  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <Link href={`/alimentacao?data=${somarDias(data, -1)}`} className="rounded-lg p-2 hover:bg-stone-100" aria-label="Dia anterior">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <div className="flex flex-col items-center">
          <span className="font-semibold">{dataLonga(data)}</span>
          <EscolherData key={data} data={data} max={hoje} caminho="/alimentacao" />
        </div>
        {data < hoje ? (
          <Link href={`/alimentacao?data=${somarDias(data, 1)}`} className="rounded-lg p-2 hover:bg-stone-100" aria-label="Dia seguinte">
            <ChevronRight className="h-5 w-5" />
          </Link>
        ) : (
          <span className="w-9" />
        )}
      </div>
      {data !== hoje && (
        <p className="mb-3 text-center text-sm">
          <Link href="/alimentacao" className="text-marca-700 underline">
            Voltar para hoje
          </Link>
        </p>
      )}

      {podeMarcar && semLista[0].n > 0 && (
        <Cartao className="mb-3 flex flex-wrap items-center gap-2 border-marca-200 bg-marca-50">
          <span className="flex-1 text-sm">
            {semLista[0].n} {semLista[0].n === 1 ? "colaborador da equipe ainda não está" : "colaboradores da equipe ainda não estão"} na lista da comida.
          </span>
          <BotaoAcao acao={trazerColaboradores} variante="secundario">
            <UserPlus className="h-4 w-4" />
            Pôr na lista
          </BotaoAcao>
        </Cartao>
      )}

      <DiaDaComida
        data={data}
        pessoas={pessoas.map(({ colaborador_id: _, ...p }) => p)}
        marcadas={marcadas}
        diarias={Object.fromEntries(diarias.map(({ pessoa_id, ...d }) => [pessoa_id, d]))}
        ultimoSetor={Object.fromEntries(ultimos.filter((u) => u.setor_id).map((u) => [u.pessoa_id, u.setor_id]))}
        setores={setores.filter((s) => s.ativo)}
        valor={valor}
        podeMarcar={podeMarcar}
        podeConfirmar={pode(papel, "lancarDiarias")}
      />

      {arquivados.length > 0 && (
        <details className="mt-6 text-sm text-stone-600">
          <summary className="cursor-pointer">Arquivados ({arquivados.length})</summary>
          <ul className="mt-2 flex flex-wrap gap-2">
            {arquivados.map((a) => (
              <li key={a.id}>
                <Link href={`/alimentacao/pessoas/${a.id}`} className="rounded-full border border-stone-300 px-3 py-1 hover:bg-stone-50">
                  {a.nome}
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

async function AbaMes({ mes }: { mes: string }) {
  const { inicio, fim } = limitesDoMes(mes);
  const [porDia, porSetor, porPessoa] = await Promise.all([
    sql<{ data: string; n: number; valor: number }[]>`
      select data, count(*)::int as n, sum(valor) as valor from alimentacao_refeicoes
      where data between ${inicio} and ${fim} group by data order by data`,
    sql<{ nome: string; n: number; valor: number }[]>`
      select coalesce(s.nome, 'SEM SETOR') as nome, count(*)::int as n, sum(r.valor) as valor
      from alimentacao_refeicoes r left join setores s on s.id = r.setor_id
      where r.data between ${inicio} and ${fim} group by 1 order by 2 desc`,
    sql<{ nome: string; n: number; valor: number }[]>`
      select p.nome, count(*)::int as n, sum(r.valor) as valor
      from alimentacao_refeicoes r join alimentacao_pessoas p on p.id = r.pessoa_id
      where r.data between ${inicio} and ${fim} group by p.nome order by 2 desc, 1`,
  ]);
  const total = porDia.reduce((s, d) => s + d.n, 0);
  const custo = porDia.reduce((s, d) => s + d.valor, 0);

  return (
    <>
      <div className="mb-3">
        <NavegarMes mes={mes} caminho="/alimentacao" outros={{ aba: "mes" }} />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-marca-50 px-3 py-2">
          <div className="text-2xl font-semibold text-marca-800">{total}</div>
          <div className="text-xs text-stone-600">quentinhas no mês</div>
        </div>
        <div className="rounded-xl bg-stone-50 px-3 py-2">
          <div className="text-2xl font-semibold">{formatarDinheiro(custo)}</div>
          <div className="text-xs text-stone-600">custo do mês</div>
        </div>
      </div>
      {total === 0 ? (
        <p className="text-sm text-stone-500">Nenhuma quentinha marcada neste mês.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Tabela titulo="Por setor" linhas={porSetor.map((l) => ({ chave: l.nome, texto: l.nome, n: l.n, valor: l.valor }))} />
          <Tabela
            titulo="Por dia"
            linhas={porDia.map((l) => ({ chave: l.data, texto: formatarData(l.data), n: l.n, valor: l.valor, href: `/alimentacao?data=${l.data}` }))}
          />
          <Tabela titulo="Por pessoa" linhas={porPessoa.map((l) => ({ chave: l.nome, texto: l.nome, n: l.n, valor: l.valor }))} />
        </div>
      )}
    </>
  );
}

function Tabela({ titulo, linhas }: { titulo: string; linhas: { chave: string; texto: string; n: number; valor: number; href?: string }[] }) {
  return (
    <Cartao className="p-0">
      <h3 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">{titulo}</h3>
      <ul className="divide-y divide-stone-100 text-sm">
        {linhas.map((l) => {
          const corpo = (
            <>
              <span className="min-w-0 flex-1 truncate">{l.texto}</span>
              <span className="tabular-nums text-stone-600">{l.n}</span>
              <span className="w-24 text-right tabular-nums">{formatarDinheiro(l.valor)}</span>
            </>
          );
          return (
            <li key={l.chave}>
              {l.href ? (
                <Link href={l.href} className="flex gap-3 px-4 py-2 hover:bg-stone-50">
                  {corpo}
                </Link>
              ) : (
                <div className="flex gap-3 px-4 py-2">{corpo}</div>
              )}
            </li>
          );
        })}
      </ul>
    </Cartao>
  );
}
