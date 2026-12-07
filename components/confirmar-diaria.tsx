"use client";

import { useState, useTransition } from "react";
import { confirmarDiaria } from "@/app/(app)/colaboradores/actions";
import { cn } from "@/lib/utils";

/**
 * A diária AZUL que veio da comida: no fim do expediente, um toque diz se ele
 * trabalhou o dia todo (fica verde), meia diária (amarelo) ou não trabalhou
 * (a diária sai; a comida continua marcada).
 */
export function ConfirmarDiaria({ diaId, compacto = false }: { diaId: string; compacto?: boolean }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  const escolher = (escolha: "todo" | "meia" | "nao") =>
    iniciar(async () => {
      setErro(null);
      const r = await confirmarDiaria(diaId, escolha).catch(() => ({ ok: false, erro: "Não deu para salvar. Confira a internet." }));
      if (!r.ok) setErro(r.erro ?? "Não deu para salvar.");
    });

  const botao = "rounded-lg px-3 font-medium disabled:opacity-50";
  return (
    <div className="flex flex-col gap-1">
      <div className={cn("flex flex-wrap gap-1.5", compacto ? "text-xs" : "text-sm")}>
        <button type="button" disabled={pendente} onClick={() => escolher("todo")} className={cn(botao, "bg-green-600 text-white", compacto ? "py-1.5" : "py-2")}>
          Dia todo
        </button>
        <button type="button" disabled={pendente} onClick={() => escolher("meia")} className={cn(botao, "bg-amber-400 text-amber-950", compacto ? "py-1.5" : "py-2")}>
          Meia diária
        </button>
        <button
          type="button"
          disabled={pendente}
          onClick={() => escolher("nao")}
          className={cn(botao, "border border-stone-300 bg-white text-stone-700", compacto ? "py-1.5" : "py-2")}
        >
          Não trabalhou
        </button>
      </div>
      {erro && <p className="text-xs text-red-700">{erro}</p>}
    </div>
  );
}
