/** A marca do sistema: o ícone do grão ao lado do nome. Sai no menu, no login e nas folhas impressas. */
export function Marca({ grande = false }: { grande?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element -- ícone pequeno e fixo, sai igual na impressão */}
      <img src="/icon.svg" alt="" width={32} height={32} className={grande ? "h-12 w-12" : "h-9 w-9"} />
      {/* o menu tem 224px de largura: o nome não pode quebrar em duas linhas */}
      <div className="whitespace-nowrap leading-tight">
        <div className={grande ? "text-lg font-semibold" : "text-[15px] font-semibold"}>Cerealista</div>
        <div className="text-xs text-stone-500">Gestão da operação</div>
      </div>
    </div>
  );
}
