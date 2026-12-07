"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Escolha de uma opção por botões grandes (bom no iPhone), que pode começar
 * sem nada escolhido. Com `obrigatorio`, segura o "Continuar" até escolher.
 * O valor vai num campo escondido com o nome e o texto para a conferência.
 */
export function EscolherUm({
  name,
  rotulo,
  opcoes,
  inicial,
  obrigatorio = false,
  mensagem = "Escolha uma opção.",
  aoMudar,
}: {
  name: string;
  rotulo: string;
  opcoes: { valor: string; texto: string; detalhe?: string }[];
  inicial?: string | null;
  obrigatorio?: boolean;
  mensagem?: string;
  aoMudar?: (valor: string) => void;
}) {
  const [escolhido, setEscolhido] = useState(inicial ?? "");
  const trava = useRef<HTMLInputElement>(null);
  useEffect(() => {
    trava.current?.setCustomValidity(obrigatorio && !escolhido ? mensagem : "");
  }, [escolhido, obrigatorio, mensagem]);
  const opcao = opcoes.find((o) => o.valor === escolhido);
  return (
    <div className="flex flex-col gap-1 text-sm font-medium text-stone-700">
      {rotulo}
      <input type="hidden" name={name} value={escolhido} data-conferir={rotulo} data-texto={opcao?.texto ?? ""} />
      {/* caixinha escondida que segura o "Continuar" (campo hidden o navegador não confere) */}
      <input ref={trava} type="checkbox" checked={!!escolhido} onChange={() => {}} tabIndex={-1} aria-hidden className="sr-only" />
      <div className="grid grid-cols-2 gap-2">
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            onClick={() => {
              const novo = !obrigatorio && escolhido === o.valor ? "" : o.valor;
              setEscolhido(novo);
              aoMudar?.(novo);
            }}
            className={cn(
              "rounded-lg border px-3 py-3 text-left text-sm",
              escolhido === o.valor
                ? "border-marca-600 bg-marca-50 font-semibold text-marca-800 ring-1 ring-marca-600"
                : "border-stone-300 bg-white font-normal text-stone-700 hover:bg-stone-50",
            )}
          >
            {o.texto}
            {o.detalhe && <span className="mt-0.5 block text-xs font-normal text-stone-500">{o.detalhe}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * Marcar várias pessoas (ou coisas) de uma lista com um toque em cada.
 * Os ids escolhidos vão separados por vírgula no campo `name`.
 */
export function EscolherVarios({
  name,
  rotulo,
  opcoes,
  inicial = [],
  mensagem = "Marque pelo menos um.",
}: {
  name: string;
  rotulo: string;
  opcoes: { valor: string; texto: string; detalhe?: string }[];
  inicial?: string[];
  mensagem?: string;
}) {
  const [marcados, setMarcados] = useState<string[]>(inicial);
  const trava = useRef<HTMLInputElement>(null);
  useEffect(() => {
    trava.current?.setCustomValidity(marcados.length ? "" : mensagem);
  }, [marcados, mensagem]);
  const alternar = (v: string) => setMarcados((m) => (m.includes(v) ? m.filter((x) => x !== v) : [...m, v]));
  const nomes = opcoes.filter((o) => marcados.includes(o.valor)).map((o) => o.texto);
  return (
    <div className="flex flex-col gap-2 text-sm font-medium text-stone-700">
      <div className="flex items-center justify-between gap-2">
        <span>{rotulo}</span>
        <span className="text-xs font-normal text-stone-500">{marcados.length} marcados</span>
      </div>
      <input type="hidden" name={name} value={marcados.join(",")} data-conferir={rotulo} data-texto={nomes.join(", ")} />
      <input ref={trava} type="checkbox" checked={marcados.length > 0} onChange={() => {}} tabIndex={-1} aria-hidden className="sr-only" />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMarcados(opcoes.map((o) => o.valor))}
          className="rounded-full border border-stone-300 px-3 py-1.5 text-xs font-normal hover:bg-stone-50"
        >
          Marcar todos
        </button>
        {marcados.length > 0 && (
          <button
            type="button"
            onClick={() => setMarcados([])}
            className="rounded-full border border-stone-300 px-3 py-1.5 text-xs font-normal hover:bg-stone-50"
          >
            Limpar
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-1.5">
        {opcoes.map((o) => {
          const sim = marcados.includes(o.valor);
          return (
            <li key={o.valor}>
              <button
                type="button"
                onClick={() => alternar(o.valor)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left",
                  sim ? "border-marca-600 bg-marca-50" : "border-stone-300 bg-white hover:bg-stone-50",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border",
                    sim ? "border-marca-600 bg-marca-600 text-white" : "border-stone-300",
                  )}
                >
                  {sim && <Check className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={cn("block", sim ? "font-semibold text-marca-900" : "font-normal")}>{o.texto}</span>
                  {o.detalhe && <span className="block text-xs font-normal text-stone-500">{o.detalhe}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
