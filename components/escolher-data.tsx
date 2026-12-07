"use client";

import { useRouter } from "next/navigation";

/** Campo de data que já leva ao dia escolhido (no iPhone abre a roda do calendário). */
export function EscolherData({ data, max, caminho }: { data: string; max?: string; caminho: string }) {
  const router = useRouter();
  return (
    <input
      type="date"
      defaultValue={data}
      max={max}
      aria-label="Escolher o dia"
      onChange={(e) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) router.push(`${caminho}?data=${e.target.value}`);
      }}
      className="mt-1 rounded-md border border-stone-200 bg-white px-2 py-0.5 text-base text-stone-600 sm:text-sm"
    />
  );
}
