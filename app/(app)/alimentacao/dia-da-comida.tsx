"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { Check, CheckCheck, Copy, MessageCircle, Pencil, Search, X } from "lucide-react";
import { ConfirmarDiaria } from "@/components/confirmar-diaria";
import { cn, dataLonga, formatarDinheiro, paraBusca } from "@/lib/utils";
import type { Setor } from "@/lib/types";
import { marcarRefeicao, marcarVarios } from "./actions";

export type PessoaDoDia = {
  id: string;
  nome: string;
  observacao: string | null;
  colaborador: string | null; // nome da ficha ligada
};

export type DiariaDoDia = { id: string; a_confirmar: boolean; meia: boolean; acertada: boolean };

/**
 * ALIMENTAÇÃO — o dia. Um toque no nome marca que a pessoa comeu (e pergunta o
 * setor onde ela trabalhou); outro toque desmarca. A marcação aparece na hora e
 * vai para o banco por trás — se o banco recusar, volta como estava e avisa.
 * Quem é ligado a uma ficha mostra embaixo a diária do dia: a azul se confirma
 * ali mesmo, no fim do expediente.
 */
export function DiaDaComida({
  data,
  pessoas,
  marcadas,
  diarias,
  ultimoSetor,
  setores,
  valor,
  podeMarcar,
  podeConfirmar,
}: {
  data: string;
  pessoas: PessoaDoDia[];
  marcadas: Record<string, string | null>; // pessoa → setor
  diarias: Record<string, DiariaDoDia>;
  ultimoSetor: Record<string, string>;
  setores: Setor[];
  valor: number;
  podeMarcar: boolean;
  podeConfirmar: boolean;
}) {
  const [, iniciar] = useTransition();
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  // o que foi tocado nesta tela e ainda pode não ter voltado do banco: vale por cima do servidor
  const [ajustes, setAjustes] = useState<Map<string, string | null | false>>(new Map());
  const [escolhendo, setEscolhendo] = useState<{ ids: string[]; titulo: string } | null>(null);
  const [ultimaEscolha, setUltimaEscolha] = useState<string | null>(null);
  const [whatsapp, setWhatsapp] = useState(false);

  // trocou de dia: o que valia para o outro dia não vale mais
  useEffect(() => setAjustes(new Map()), [data]);

  const nomeSetor = useMemo(() => new Map(setores.map((s) => [s.id, s.nome])), [setores]);

  /** pessoa → setor (null = marcada sem setor); ausente = não comeu. */
  const comeu = useMemo(() => {
    const m = new Map<string, string | null>(Object.entries(marcadas));
    ajustes.forEach((v, k) => (v === false ? m.delete(k) : m.set(k, v)));
    return m;
  }, [marcadas, ajustes]);

  const visiveis = useMemo(() => {
    const b = paraBusca(busca);
    return b ? pessoas.filter((p) => paraBusca(`${p.nome} ${p.observacao ?? ""} ${p.colaborador ?? ""}`).includes(b)) : pessoas;
  }, [pessoas, busca]);

  const total = comeu.size;
  const faltam = visiveis.filter((p) => !comeu.has(p.id));

  function desfazer(ids: string[], mensagem: string) {
    setAjustes((m) => {
      const n = new Map(m);
      ids.forEach((id) => n.delete(id));
      return n;
    });
    setErro(mensagem);
  }

  function tocar(p: PessoaDoDia) {
    if (!podeMarcar) return;
    setErro(null);
    if (!comeu.has(p.id)) {
      setEscolhendo({ ids: [p.id], titulo: p.nome });
      return;
    }
    setAjustes((m) => new Map(m).set(p.id, false));
    iniciar(async () => {
      const r = await marcarRefeicao(p.id, data, null, false).catch(() => ({ ok: false, erro: "Não deu para salvar. Confira a internet." }));
      if (!r.ok) desfazer([p.id], r.erro ?? "Não deu para salvar.");
    });
  }

  function escolheuSetor(setorId: string) {
    const alvo = escolhendo;
    setEscolhendo(null);
    setUltimaEscolha(setorId);
    if (!alvo) return;
    setAjustes((m) => {
      const n = new Map(m);
      alvo.ids.forEach((id) => n.set(id, setorId));
      return n;
    });
    iniciar(async () => {
      const r =
        alvo.ids.length === 1
          ? await marcarRefeicao(alvo.ids[0], data, setorId, true).catch(() => ({ ok: false, erro: "Não deu para salvar. Confira a internet." }))
          : await marcarVarios(alvo.ids, data, setorId).catch(() => ({ ok: false, erro: "Não deu para salvar. Confira a internet." }));
      if (!r.ok) desfazer(alvo.ids, r.erro ?? "Não deu para salvar.");
    });
  }

  // o setor sugerido: o da última vez desta pessoa, ou o último escolhido nesta tela
  const sugerido = escolhendo?.ids.length === 1 ? (ultimoSetor[escolhendo.ids[0]] ?? ultimaEscolha) : ultimaEscolha;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-marca-50 px-3 py-2">
          <div className="text-2xl font-semibold text-marca-800">{total}</div>
          <div className="text-xs text-stone-600">{total === 1 ? "quentinha" : "quentinhas"}</div>
        </div>
        <div className="rounded-xl bg-stone-50 px-3 py-2">
          <div className="text-2xl font-semibold">{formatarDinheiro(total * valor)}</div>
          <div className="text-xs text-stone-600">a {formatarDinheiro(valor)} cada (marcação nova)</div>
        </div>
      </div>

      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</p>}

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-[12rem] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Procurar nome"
            className="h-10 w-full rounded-lg border border-stone-300 bg-white pl-9 pr-3 text-base sm:text-sm"
          />
        </div>
        {podeMarcar && faltam.length > 0 && (
          <button
            type="button"
            onClick={() => setEscolhendo({ ids: faltam.map((p) => p.id), titulo: `${faltam.length} que faltam` })}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 text-sm"
          >
            <CheckCheck className="h-4 w-4" />
            Marcar {busca ? "os da busca" : "todos"}
          </button>
        )}
        {total > 0 && (
          <button
            type="button"
            onClick={() => setWhatsapp(true)}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-marca-600 px-3 text-sm font-medium text-white"
          >
            <MessageCircle className="h-4 w-4" />
            Confirmar quentinhas
          </button>
        )}
      </div>

      <ul className="flex flex-col gap-1.5">
        {visiveis.map((p) => {
          const marcada = comeu.has(p.id);
          const setor = comeu.get(p.id);
          const d = diarias[p.id];
          return (
            <li key={p.id} className={cn("rounded-xl border", marcada ? "border-marca-300 bg-marca-50" : "border-stone-200 bg-white")}>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => tocar(p)} disabled={!podeMarcar} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left">
                  <span
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2",
                      marcada ? "border-marca-600 bg-marca-600 text-white" : "border-stone-300",
                    )}
                  >
                    {marcada && <Check className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate", marcada ? "font-semibold" : "font-medium text-stone-800")}>{p.nome}</span>
                    <span className="block truncate text-xs text-stone-500">
                      {[marcada && setor && nomeSetor.get(setor), p.colaborador && p.colaborador !== p.nome && `ficha: ${p.colaborador}`, p.observacao]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </button>
                {podeMarcar && marcada && (
                  <button
                    type="button"
                    onClick={() => setEscolhendo({ ids: [p.id], titulo: `${p.nome} — trocar o setor` })}
                    className="mr-1 rounded-lg px-2 py-2 text-xs text-marca-700 hover:bg-marca-100"
                  >
                    Setor
                  </button>
                )}
                {podeMarcar && (
                  <Link href={`/alimentacao/pessoas/${p.id}`} className="mr-2 rounded-lg p-2 text-stone-400 hover:bg-stone-100" aria-label={`Corrigir ${p.nome}`}>
                    <Pencil className="h-4 w-4" />
                  </Link>
                )}
              </div>
              {d && (
                <div className="border-t border-stone-200/70 px-3 py-2">
                  {d.a_confirmar && !d.acertada ? (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-medium text-sky-800">Diária a confirmar</span>
                      {podeConfirmar && <ConfirmarDiaria diaId={d.id} compacto />}
                    </div>
                  ) : (
                    <span className="text-xs text-stone-600">
                      Diária: {d.acertada ? "já acertada" : d.meia ? "meia diária" : "dia todo"}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
        {visiveis.length === 0 && <li className="px-3 py-6 text-center text-sm text-stone-500">Ninguém na lista{busca && " com esse nome"}.</li>}
      </ul>

      {escolhendo && (
        <Gaveta titulo={escolhendo.titulo} aoFechar={() => setEscolhendo(null)}>
          <p className="mb-3 text-sm text-stone-600">Em que plantação (setor) trabalhou hoje?</p>
          {setores.length === 0 && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Nenhuma plantação cadastrada. Cadastre em Setores (plantações) e volte aqui.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {setores.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => escolheuSetor(s.id)}
                className={cn(
                  "rounded-lg border px-3 py-3 text-left text-sm",
                  s.id === sugerido ? "border-marca-600 bg-marca-50 font-semibold text-marca-800 ring-1 ring-marca-600" : "border-stone-300 bg-white",
                )}
              >
                {s.nome}
                {s.id === sugerido && <span className="block text-xs font-normal text-stone-500">o da última vez</span>}
              </button>
            ))}
          </div>
        </Gaveta>
      )}

      {whatsapp && <RecadoWhatsapp data={data} comeu={comeu} nomeSetor={nomeSetor} aoFechar={() => setWhatsapp(false)} />}
    </div>
  );
}

/** Painel que sobe de baixo (bom no iPhone). */
function Gaveta({ titulo, aoFechar, children }: { titulo: string; aoFechar: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-black/40" onClick={aoFechar} />
      <div className="relative max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-4 pb-8 shadow-xl sm:rounded-2xl sm:pb-4">
        <div className="mb-3 flex items-start justify-between gap-2">
          <h3 className="font-semibold">{titulo}</h3>
          <button type="button" onClick={aoFechar} className="rounded-lg p-1 hover:bg-stone-100" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** O total do dia, por setor, pronto para mandar no WhatsApp (dá para mexer no texto antes). */
function RecadoWhatsapp({
  data,
  comeu,
  nomeSetor,
  aoFechar,
}: {
  data: string;
  comeu: Map<string, string | null>;
  nomeSetor: Map<string, string>;
  aoFechar: () => void;
}) {
  const porSetor = new Map<string, number>();
  comeu.forEach((s) => {
    const nome = (s && nomeSetor.get(s)) || "SEM SETOR";
    porSetor.set(nome, (porSetor.get(nome) ?? 0) + 1);
  });
  const total = comeu.size;
  const inicial = [
    `*Quentinhas — ${dataLonga(data)} de ${data.slice(0, 4)}*`,
    ...Array.from(porSetor.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([s, n]) => `${s}: ${n}`),
    `Total: *${total} ${total === 1 ? "quentinha" : "quentinhas"}*`,
  ].join("\n");
  const [texto, setTexto] = useState(inicial);
  const [copiado, setCopiado] = useState(false);

  return (
    <Gaveta titulo="Confirmar as quentinhas" aoFechar={aoFechar}>
      <div className="mb-3 rounded-xl bg-marca-50 px-3 py-3 text-center">
        <p className="text-4xl font-semibold text-marca-700">{total}</p>
        <p className="text-sm text-stone-600">
          {total === 1 ? "quentinha" : "quentinhas"} · {dataLonga(data)}
        </p>
      </div>
      <label className="mb-1 block text-sm font-medium text-stone-700" htmlFor="recado">
        Mensagem
      </label>
      <textarea
        id="recado"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setCopiado(false);
        }}
        rows={Math.min(10, porSetor.size + 3)}
        className="mb-3 w-full rounded-lg border border-stone-300 px-3 py-2 text-base sm:text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(texto);
              setCopiado(true);
            } catch {
              // sem permissão de copiar: o texto continua na caixa para copiar na mão
            }
          }}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-stone-300 text-sm font-medium"
        >
          {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copiado ? "Copiado" : "Copiar"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(texto)}`}
          target="_blank"
          rel="noreferrer"
          onClick={() => setTimeout(aoFechar, 300)}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-green-600 text-sm font-medium text-white"
        >
          <MessageCircle className="h-4 w-4" />
          WhatsApp
        </a>
      </div>
    </Gaveta>
  );
}
