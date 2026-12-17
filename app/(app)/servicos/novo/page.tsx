import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listarSetores } from "@/lib/setores";
import { Assistente } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Cartao, Titulo } from "@/components/ui";
import { iniciarServico } from "../actions";
import { CamposInicio, type MaquinaLivre } from "../campos-inicio";

export default async function IniciarServicoPage() {
  const eu = await exigirUsuario("operarMaquina");
  const [maquinas, setores, operadores] = await Promise.all([
    // só as que vão por hora (ou km) e não estão em serviço agora
    sql<MaquinaLivre[]>`
      select m.id, m.nome, m.controle, m.leitura_atual, m.setor_id
      from v_maquinas m
      where m.ativo and m.controle <> 'nenhum' and m.cobranca in ('hora', 'km')
        and not exists (select 1 from maquina_servicos s where s.maquina_id = m.id and s.finalizado_em is null)
      order by m.nome`,
    listarSetores(),
    sql<{ id: string; nome: string }[]>`select id, nome from colaboradores where ativo order by nome`,
  ]);
  return (
    <>
      <Voltar href="/servicos">Serviço das máquinas</Voltar>
      <Titulo>Iniciar serviço</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={iniciarServico} textoBotao="Iniciar">
          <CamposInicio
            maquinas={maquinas}
            setores={setores.filter((s) => s.ativo)}
            operadores={operadores}
            escolherOperador={eu.papel !== "operador"}
          />
        </Assistente>
      </Cartao>
    </>
  );
}
