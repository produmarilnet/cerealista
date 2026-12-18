"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * A ordem nova aparece sem o operador precisar recarregar: a lista se atualiza
 * ao voltar para o app e a cada minuto com a tela aberta.
 */
export function AtualizarAoVoltar() {
  const router = useRouter();
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", atualizar);
    const relogio = setInterval(atualizar, 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", atualizar);
      clearInterval(relogio);
    };
  }, [router]);
  return null;
}
