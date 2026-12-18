import Link from "next/link";
import { CircleStop, Pause, Play, Plus, Send } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { diaEHoraDe, horaDe, horasTrabalhadas, textoLeitura, ultimaLeitura } from "@/lib/servicos";
import { formatarData, formatarNumero, hoje } from "@/lib/utils";
import { BotaoAcao } from "@/components/formulario";
import { Voltar } from "@/components/navegar";
import { Aviso, Cartao, Etiqueta, Titulo, classeBotao } from "@/components/ui";
import { cancelarOrdem, cancelarServico } from "./actions";
import { AtualizarAoVoltar } from "./atualizar-ao-voltar";
import { ordensEsperando, servicosDaTela, type OrdemNaTela, type ServicoNaTela } from "./dados";

/**
 * O serviço das máquinas, como no PRODUMAR: o operador inicia com o
 * horímetro, pausa e continua quantas vezes precisar e finaliza no fim do dia.
 * O encarregado direciona (máquina + colaborador → plantação) e a ordem aparece
 * aqui, na tela do operador, com o botão de iniciar.
 */
export default async function ServicosPage({ searchParams }: { searchParams: { terminou?: string; direcionou?: string } }) {
  const eu = await exigirUsuario("operarMaquina");
  const operador = eu.papel === "operador";
  const direciona = pode(eu.papel, "direcionarMaquina");
  const [ordens, abertos, terminados, [acabou]] = await Promise.all([
    ordensEsperando(eu),
    servicosDaTela(eu, { abertos: true }),
    servicosDaTela(eu, { terminadosEm: hoje() }),
    searchParams.terminou ? servicosDaTela(eu, { id: searchParams.terminou }) : Promise.resolve([]),
  ]);

  return (
    <>
      {!operador && <Voltar href="/">Início</Voltar>}
      <Titulo
        acao={
          <div className="flex flex-wrap gap-2">
            {/* com ordem esperando, o caminho do operador é o "Iniciar" da ordem */}
            <Link href="/servicos/novo" className={classeBotao(direciona || ordens.length > 0 ? "secundario" : "primario")}>
              <Plus className="h-4 w-4" />
              {operador && ordens.length > 0 ? "Outro serviço" : "Iniciar serviço"}
            </Link>
            {direciona && (
              <Link href="/servicos/direcionar" className={classeBotao()}>
                <Send className="h-4 w-4" />
                Direcionar máquina
              </Link>
            )}
          </div>
        }
      >
        Serviço das máquinas
      </Titulo>
      <p className="-mt-2 mb-4 text-sm text-stone-500">
        Começou: anote o horímetro. Parou (almoço, chuva, abastecer): pause e, na volta, continue. No fim do dia, finalize
        com o horímetro final — as horas vão para a plantação.
      </p>
      <AtualizarAoVoltar />

      {searchParams.direcionou && (
        <div className="mb-4">
          <Aviso tipo="ok">Máquina direcionada. A ordem está na lista abaixo, esperando o operador iniciar.</Aviso>
        </div>
      )}

      {acabou?.finalizado_em && (
        <div className="mb-4">
          <Aviso tipo="ok">
            {acabou.maquina} finalizada: trabalhou <strong>{formatarNumero(acabou.horas ?? 0)} {acabou.controle === "km" ? "km" : "h"}</strong> em{" "}
            {acabou.setor} ({textoLeitura(acabou.leitura_inicial)} → {textoLeitura(acabou.leitura_final ?? 0)}).
          </Aviso>
        </div>
      )}

      {operador && !eu.colaborador_id && (
        <div className="mb-4">
          <Aviso>
            Seu acesso ainda não está ligado à sua ficha de colaborador: as ordens do encarregado não chegam aqui. Peça ao
            administrador.
          </Aviso>
        </div>
      )}

      {ordens.length > 0 && (
        <section className="mb-4">
          <h2 className="mb-2 font-semibold">{operador ? "Para você iniciar" : "Esperando o operador iniciar"}</h2>
          <div className="flex flex-col gap-3">
            {ordens.map((o) => (
              <CartaoOrdem key={o.id} o={o} operador={operador} podeCancelar={direciona} />
            ))}
          </div>
        </section>
      )}

      {ordens.length > 0 && abertos.length > 0 && <h2 className="mb-2 font-semibold">Em serviço</h2>}
      {abertos.length === 0 ? (
        <Cartao className="mb-4">
          <p className="text-sm text-stone-500">Nenhuma máquina em serviço agora.</p>
        </Cartao>
      ) : (
        <div className="mb-4 flex flex-col gap-3">
          {abertos.map((s) => (
            <CartaoServico key={s.id} s={s} cancelar={pode(eu.papel, "lancarUsoMaquina")} />
          ))}
        </div>
      )}

      {terminados.length > 0 && (
        <Cartao>
          <h2 className="mb-2 font-semibold">Finalizados hoje</h2>
          <ul className="divide-y divide-stone-100 text-sm">
            {terminados.map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                <span className="min-w-0 flex-1">
                  <strong>{s.maquina}</strong>
                  <span className="text-stone-500">
                    {" "}
                    · {s.setor}
                    {s.operador_nome && ` · ${s.operador_nome}`} · {horaDe(s.iniciado_em)}–{horaDe(s.finalizado_em)}
                  </span>
                </span>
                <span className="text-stone-600">
                  {textoLeitura(s.leitura_inicial)} → {textoLeitura(s.leitura_final ?? 0)}
                </span>
                <span className="w-16 text-right font-medium">
                  {formatarNumero(s.horas ?? 0)} {s.controle === "km" ? "km" : "h"}
                </span>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </>
  );
}

/** A ordem do encarregado: o operador só toca em Iniciar e anota o horímetro. */
function CartaoOrdem({ o, operador, podeCancelar }: { o: OrdemNaTela; operador: boolean; podeCancelar: boolean }) {
  const dia = hoje();
  return (
    <Cartao className="border-sky-300">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-semibold">{o.maquina}</h3>
        <Etiqueta cor={o.data < dia ? "amarelo" : o.data === dia ? "verde" : "cinza"}>
          {o.data === dia ? "Para hoje" : o.data < dia ? `Era para ${formatarData(o.data)}` : `Para ${formatarData(o.data)}`}
        </Etiqueta>
      </div>
      <p className="font-medium text-stone-800">{o.setor}</p>
      {!operador && <p className="text-sm text-stone-600">Operador: {o.colaborador}</p>}
      {o.descricao && <p className="whitespace-pre-line text-sm text-stone-600">{o.descricao}</p>}
      <p className="mt-1 text-sm text-stone-500">
        {o.mandou && `Mandado por ${o.mandou} · `}a máquina parou em {textoLeitura(o.leitura_atual)} {o.controle === "km" ? "km" : "h"}
      </p>
      {!operador && !o.tem_acesso && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {o.colaborador} não tem acesso de operador ligado à ficha: a ordem não aparece no celular dele. O administrador liga
          em Usuários; enquanto isso, dá para iniciar por aqui.
        </p>
      )}
      {o.ocupada && (
        <p className="mt-2 text-sm text-amber-800">A máquina está em outro serviço: ele precisa ser finalizado antes deste.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {!o.ocupada && (
          <Link
            href={`/servicos/ordem/${o.id}`}
            className={classeBotao(operador ? "primario" : "secundario", operador ? "h-12 flex-1 text-base" : undefined)}
          >
            <Play className="h-4 w-4" />
            Iniciar
          </Link>
        )}
        {podeCancelar && (
          <BotaoAcao
            acao={cancelarOrdem.bind(null, o.id)}
            variante="fantasma"
            confirmar={`Cancelar a ordem da ${o.maquina} para ${o.colaborador}?`}
          >
            Cancelar ordem
          </BotaoAcao>
        )}
      </div>
    </Cartao>
  );
}

function CartaoServico({ s, cancelar }: { s: ServicoNaTela; cancelar: boolean }) {
  const pausa = s.pausas.find((p) => !p.voltou_em);
  const unidade = s.controle === "km" ? "km" : "h";
  const ultima = ultimaLeitura(s.leitura_inicial, s.pausas);
  const ateAgora = horasTrabalhadas(s.leitura_inicial, ultima, s.pausas);
  return (
    <Cartao className={pausa ? "border-amber-300" : "border-green-300"}>
      <div id={`s-${s.id}`} className="scroll-mt-4">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{s.maquina}</h2>
          {pausa ? <Etiqueta cor="amarelo">Pausado desde {horaDe(pausa.pausou_em)}</Etiqueta> : <Etiqueta cor="verde">Trabalhando</Etiqueta>}
        </div>
        <p className="text-sm text-stone-600">
          {[s.setor, s.operador_nome, s.descricao].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-1 text-sm text-stone-500">
          Começou {diaEHoraDe(s.iniciado_em)} com {textoLeitura(s.leitura_inicial)} {unidade}
          {ateAgora > 0 && ` · até a última anotação: ${formatarNumero(ateAgora)} ${unidade}`}
        </p>

        {s.pausas.length > 0 && (
          <ul className="mt-2 space-y-0.5 text-xs text-stone-500">
            {s.pausas.map((p) => (
              <li key={p.id}>
                Pausa {p.numero}: {horaDe(p.pausou_em)} com {textoLeitura(p.leitura_pausa)}
                {p.motivo && ` (${p.motivo.toLowerCase()})`}
                {p.voltou_em ? ` → voltou ${horaDe(p.voltou_em)} com ${textoLeitura(p.leitura_volta ?? 0)}` : " → ainda parado"}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          {pausa ? (
            <Link href={`/servicos/${s.id}/continuar`} className={classeBotao()}>
              <Play className="h-4 w-4" />
              Continuar
            </Link>
          ) : (
            <Link href={`/servicos/${s.id}/pausar`} className={classeBotao("secundario")}>
              <Pause className="h-4 w-4" />
              Pausar
            </Link>
          )}
          <Link href={`/servicos/${s.id}/finalizar`} className={classeBotao(pausa ? "secundario" : "primario")}>
            <CircleStop className="h-4 w-4" />
            Finalizar
          </Link>
          {cancelar && (
            <BotaoAcao
              acao={cancelarServico.bind(null, s.id)}
              variante="fantasma"
              confirmar={`Apagar este serviço da ${s.maquina}? Foi aberto por engano? Nada vai para a plantação.`}
            >
              Apagar
            </BotaoAcao>
          )}
        </div>
      </div>
    </Cartao>
  );
}
