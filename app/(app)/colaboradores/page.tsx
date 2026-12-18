import Link from "next/link";
import { CalendarCheck, ChevronRight, Plus } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { NOME_TIPO, textoDiarias } from "@/lib/colaboradores";
import { listarSetores, nomesDosSetores } from "@/lib/setores";
import type { ColaboradorComSaldo } from "@/lib/types";
import { formatarData, formatarDinheiro } from "@/lib/utils";
import { Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { Voltar } from "@/components/navegar";

/** A turma: quem é, como é pago e, para quem cuida do dinheiro, quanto ainda se deve a cada um. */
export default async function ColaboradoresPage({ searchParams }: { searchParams: { ver?: string } }) {
  const eu = await exigirUsuario("verColaboradores");
  const verDinheiro = pode(eu.papel, "pagarColaboradores");
  const desligados = searchParams.ver === "desligados";

  const fazFicha = !desligados && pode(eu.papel, "gerenciarColaboradores");
  const [colaboradores, setores, semFicha] = await Promise.all([
    sql<ColaboradorComSaldo[]>`select * from v_colaboradores where ativo = ${!desligados} order by nome`,
    listarSetores(),
    // gente da lista da comida que não tem ficha: pode ter sido posta lá achando que era o cadastro
    fazFicha
      ? sql<{ id: string; nome: string; observacao: string | null }[]>`
          select id, nome, observacao from alimentacao_pessoas
          where ativo and colaborador_id is null order by nome`
      : Promise.resolve([]),
  ]);
  const nomeSetor = nomesDosSetores(setores);
  const totalSaldo = colaboradores.reduce((s, c) => s + Math.max(0, c.saldo), 0);
  const azuis = colaboradores.reduce((s, c) => s + c.azuis, 0);

  return (
    <>
      <Voltar href="/">Início</Voltar>
      <Titulo
        acao={
          <div className="flex flex-wrap gap-2">
            {pode(eu.papel, "lancarDiarias") && (
              <Link href="/colaboradores/lancar-dia" className={classeBotao("secundario")}>
                <CalendarCheck className="h-4 w-4" />
                Lançar o dia
              </Link>
            )}
            {pode(eu.papel, "gerenciarColaboradores") && (
              <Link href="/colaboradores/novo" className={classeBotao()}>
                <Plus className="h-4 w-4" />
                Novo colaborador
              </Link>
            )}
          </div>
        }
      >
        Colaboradores
      </Titulo>

      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Link
          href="/colaboradores"
          className={desligados ? "rounded-full px-3 py-1 text-stone-600 hover:bg-stone-100" : "rounded-full bg-marca-100 px-3 py-1 font-medium text-marca-800"}
        >
          Na equipe
        </Link>
        <Link
          href="/colaboradores?ver=desligados"
          className={desligados ? "rounded-full bg-marca-100 px-3 py-1 font-medium text-marca-800" : "rounded-full px-3 py-1 text-stone-600 hover:bg-stone-100"}
        >
          Desligados
        </Link>
        {!desligados && verDinheiro && (
          <span className="ml-auto text-stone-600">
            A pagar: <strong>{formatarDinheiro(totalSaldo)}</strong>
          </span>
        )}
      </div>
      {!desligados && azuis > 0 && (
        <p className="mb-4 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">
          {azuis} {azuis === 1 ? "diária azul" : "diárias azuis"} da comida esperando o &quot;dia todo&quot; ou &quot;meia&quot;. Confirme na
          ficha de cada um ou na Alimentação.
        </p>
      )}

      {semFicha.length > 0 && (
        <div className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p>
            Na lista da comida, mas sem ficha de colaborador (não aparecem aqui). Se trabalham para a cerealista, faça a
            ficha — a comida dos últimos 7 dias vira diária azul:
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {semFicha.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/colaboradores/novo?nome=${encodeURIComponent(p.nome)}`}
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1 hover:bg-amber-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {p.nome}
                  {p.observacao && <span className="text-amber-700">({p.observacao})</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Cartao className="p-0">
        {colaboradores.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-stone-500">
            {desligados ? "Ninguém desligado." : "Nenhum colaborador cadastrado ainda."}
          </p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {colaboradores.map((c) => (
              <li key={c.id}>
                <Link href={`/colaboradores/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-stone-50">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{c.nome}</span>
                      {c.apelido && <span className="text-sm text-stone-500">({c.apelido})</span>}
                      {c.azuis > 0 && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">{c.azuis} a confirmar</span>}
                      {c.tipo !== "diarista" && <Etiqueta cor="cinza">{NOME_TIPO[c.tipo]}</Etiqueta>}
                    </div>
                    <div className="text-sm text-stone-500">
                      {[c.funcao, c.setor_id && nomeSetor.get(c.setor_id)].filter(Boolean).join(" · ")}
                      {c.ultimo_dia && ` · último dia ${formatarData(c.ultimo_dia)}`}
                    </div>
                    {verDinheiro && (c.a_receber > 0 || c.vales_pendentes > 0) && (
                      <div className="text-sm">
                        {c.dias_pendentes > 0 && <span className="text-stone-600">{textoDiarias(c.dias_pendentes)} · </span>}
                        <span className={c.saldo < 0 ? "font-medium text-red-700" : "font-medium text-green-800"}>
                          {c.saldo < 0 ? `deve ${formatarDinheiro(-c.saldo)}` : `a receber ${formatarDinheiro(c.saldo)}`}
                        </span>
                      </div>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  );
}
