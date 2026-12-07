import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { mesVizinho, nomeDoMes } from "@/lib/utils";

/** ‹ Dezembro de 2026 › — troca o mês pela URL (?mes=AAAA-MM), mantendo o resto. */
export function NavegarMes({
  mes,
  caminho,
  outros = {},
}: {
  mes: string;
  caminho: string;
  outros?: Record<string, string>;
}) {
  const link = (m: string) => `${caminho}?${new URLSearchParams({ ...outros, mes: m }).toString()}`;
  return (
    <div className="flex items-center gap-1">
      <Link href={link(mesVizinho(mes, -1))} className="rounded-lg p-2 hover:bg-stone-100" aria-label="Mês anterior">
        <ChevronLeft className="h-5 w-5" />
      </Link>
      <span className="min-w-[10rem] text-center font-medium">{nomeDoMes(mes)}</span>
      <Link href={link(mesVizinho(mes, 1))} className="rounded-lg p-2 hover:bg-stone-100" aria-label="Mês seguinte">
        <ChevronRight className="h-5 w-5" />
      </Link>
    </div>
  );
}

/** Lê ?mes=AAAA-MM; inválido ou ausente → o mês de `hoje`. */
export function mesDaUrl(valor: string | undefined, hoje: string): string {
  return valor && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : hoje.slice(0, 7);
}

/** Lê ?data=AAAA-MM-DD; inválido ou ausente → `padrao`. */
export function dataDaUrl(valor: string | undefined, padrao: string): string {
  return valor && /^\d{4}-\d{2}-\d{2}$/.test(valor) && !Number.isNaN(Date.parse(valor)) ? valor : padrao;
}

/** Link de voltar, pequeno, em cima do título. */
export function Voltar({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mb-2 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800">
      <ChevronLeft className="h-4 w-4" />
      {children}
    </Link>
  );
}
