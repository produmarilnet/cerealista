import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import { hoje } from "@/lib/utils";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { direcionarMaquina } from "../actions";
import { CamposOrdem, type ColaboradorDaOrdem, type MaquinaDaOrdem } from "../campos-ordem";

/** O encarregado manda uma máquina e um colaborador para uma plantação; o operador inicia no celular. */
export default async function DirecionarPage() {
  await exigirUsuario("direcionarMaquina");
  const [maquinas, setores, colaboradores] = await Promise.all([
    // a que está em serviço também entra: a ordem pode ser para depois
    sql<MaquinaDaOrdem[]>`
      select m.id, m.nome, m.setor_id,
        (select t.nome from maquina_servicos s join setores t on t.id = s.setor_id
          where s.maquina_id = m.id and s.finalizado_em is null) as em_servico
      from maquinas m
      where m.ativo and m.controle <> 'nenhum' and m.cobranca in ('hora', 'km')
      order by m.nome`,
    listarSetores(),
    // primeiro quem recebe a ordem no celular
    sql<ColaboradorDaOrdem[]>`
      select * from (
        select c.id, c.nome, c.apelido, c.funcao,
          exists (select 1 from usuarios u where u.colaborador_id = c.id and u.papel = 'operador' and u.ativo) as tem_acesso
        from colaboradores c where c.ativo
      ) x order by x.tem_acesso desc, x.nome`,
  ]);
  return (
    <>
      <Voltar href="/servicos">Serviço das máquinas</Voltar>
      <Titulo>Direcionar máquina</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={direcionarMaquina} textoBotao="Mandar a ordem">
          <CamposOrdem maquinas={maquinas} setores={setores.filter((s) => s.ativo)} colaboradores={colaboradores} hoje={hoje()} />
        </Assistente>
      </Cartao>
    </>
  );
}
