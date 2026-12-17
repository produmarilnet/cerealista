import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, HardHat, Timer, Tractor, UtensilsCrossed } from "lucide-react";
import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pode } from "@/lib/permissoes";
import { dataLonga, formatarDinheiro, formatarNumero, hoje, limitesDoMes } from "@/lib/utils";
import { Aviso, Cartao, Titulo, classeBotao } from "@/components/ui";

export default async function PainelPage({ searchParams }: { searchParams: { "sem-permissao"?: string } }) {
  const eu = await exigirUsuario();
  // o operador só tem o serviço da máquina: o painel dele é essa tela
  if (eu.papel === "operador") redirect("/servicos");
  const dia = hoje();
  const { inicio, fim } = limitesDoMes(dia.slice(0, 7));

  const [n] = await sql<
    {
      quentinhas_hoje: number;
      quentinhas_mes: number;
      comida_mes: number;
      diarias_hoje: number;
      azuis: number;
      a_pagar: number;
      horas_hoje: number;
      maquinas_hoje: number;
    }[]
  >`
    select
      (select count(*) from alimentacao_refeicoes where data = ${dia})::int as quentinhas_hoje,
      (select count(*) from alimentacao_refeicoes where data between ${inicio} and ${fim})::int as quentinhas_mes,
      coalesce((select sum(valor) from alimentacao_refeicoes where data between ${inicio} and ${fim}), 0) as comida_mes,
      coalesce((select sum(case when meia then 0.5 else 1 end) from colaborador_dias where data = ${dia} and not a_confirmar), 0)::float as diarias_hoje,
      (select count(*) from colaborador_dias where a_confirmar and acerto_id is null)::int as azuis,
      coalesce((select sum(greatest(saldo, 0)) from v_colaboradores where ativo), 0) as a_pagar,
      coalesce((select sum(quantidade) from maquina_usos where data = ${dia} and cobranca = 'hora'), 0)::float as horas_hoje,
      (select count(distinct maquina_id) from maquina_usos where data = ${dia})::int as maquinas_hoje`;

  return (
    <>
      <Titulo>Olá, {eu.nome.split(" ")[0]}</Titulo>
      <p className="-mt-3 mb-4 text-sm text-stone-500">{dataLonga(dia)}</p>
      {searchParams["sem-permissao"] && (
        <div className="mb-4">
          <Aviso>Seu usuário não tem acesso a essa tela.</Aviso>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {pode(eu.papel, "marcarAlimentacao") && (
          <Link href="/alimentacao" className={classeBotao()}>
            <UtensilsCrossed className="h-4 w-4" />
            Presença e comida
          </Link>
        )}
        {pode(eu.papel, "lancarDiarias") && (
          <Link href="/colaboradores/lancar-dia" className={classeBotao("secundario")}>
            <CalendarCheck className="h-4 w-4" />
            Lançar o dia
          </Link>
        )}
        {pode(eu.papel, "operarMaquina") && (
          <Link href="/servicos" className={classeBotao("secundario")}>
            <Timer className="h-4 w-4" />
            Serviço das máquinas
          </Link>
        )}
        {pode(eu.papel, "lancarUsoMaquina") && (
          <Link href="/maquinas" className={classeBotao("secundario")}>
            <Tractor className="h-4 w-4" />
            Uso de máquina
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Cartao>
          <Cabecalho icone={<UtensilsCrossed className="h-5 w-5 text-marca-600" />} titulo="Presença e comida" />
          <div className="grid grid-cols-2 gap-3">
            <Numero href="/alimentacao" valor={String(n.quentinhas_hoje)} texto="quentinhas hoje" />
            <Numero href="/alimentacao?aba=mes" valor={String(n.quentinhas_mes)} texto={`no mês · ${formatarDinheiro(n.comida_mes)}`} />
          </div>
        </Cartao>

        <Cartao>
          <Cabecalho icone={<HardHat className="h-5 w-5 text-marca-600" />} titulo="Colaboradores" />
          <div className="grid grid-cols-2 gap-3">
            <Numero href="/colaboradores" valor={formatarNumero(n.diarias_hoje)} texto="diárias hoje" />
            <Numero href="/colaboradores" valor={String(n.azuis)} texto="azuis a confirmar" alerta={n.azuis > 0} />
            {pode(eu.papel, "pagarColaboradores") && (
              <Numero href="/colaboradores" valor={formatarDinheiro(n.a_pagar)} texto="a pagar (saldo)" largo />
            )}
          </div>
        </Cartao>

        <Cartao>
          <Cabecalho icone={<Tractor className="h-5 w-5 text-marca-600" />} titulo="Máquinas" />
          <div className="grid grid-cols-2 gap-3">
            <Numero href="/maquinas" valor={String(n.maquinas_hoje)} texto="trabalharam hoje" />
            <Numero href="/maquinas" valor={formatarNumero(n.horas_hoje)} texto="horas de trator hoje" />
          </div>
        </Cartao>
      </div>
    </>
  );
}

function Cabecalho({ icone, titulo }: { icone: React.ReactNode; titulo: string }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      {icone}
      <h2 className="font-semibold">{titulo}</h2>
    </div>
  );
}

function Numero({ href, valor, texto, alerta, largo }: { href: string; valor: string; texto: string; alerta?: boolean; largo?: boolean }) {
  return (
    <Link href={href} className={`rounded-lg border border-stone-200 px-3 py-2 hover:bg-stone-50 ${largo ? "col-span-2" : ""}`}>
      <div className={alerta ? "text-2xl font-semibold text-sky-700" : "text-2xl font-semibold"}>{valor}</div>
      <div className="text-xs text-stone-500">{texto}</div>
    </Link>
  );
}
