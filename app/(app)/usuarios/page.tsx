import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { cn } from "@/lib/utils";
import { NOME_PAPEL, PAPEIS, type Usuario } from "@/lib/types";
import { BotaoAcao } from "@/components/formulario";
import { Cartao, Etiqueta, Titulo } from "@/components/ui";
import { alternarAtivo, criarUsuario, ligarFicha, mudarPapel, redefinirSenha } from "./actions";
import { LigarFicha, NovoUsuario, TrocarSenha } from "./acesso-usuario";
import { Voltar } from "@/components/navegar";

const O_QUE_CADA_UM_FAZ: Record<string, string> = {
  admin: "Tudo, inclusive cadastrar usuários.",
  financeiro:
    "Cadastra colaboradores, setores e máquinas, lança vales e faz os acertos; também marca diária, comida e uso de máquina.",
  encarregado:
    "Marca as diárias, a comida do dia e o uso das máquinas, e direciona máquina e operador para a plantação. Não mexe em dinheiro (vale e acerto).",
  operador:
    "Entra pelo celular e só vê o serviço da máquina: recebe a ordem do encarregado, inicia com o horímetro, pausa, continua e finaliza. Não vê valores.",
  visualizador: "Só consulta, não altera nada.",
};

export default async function UsuariosPage() {
  const eu = await exigirUsuario("gerenciarUsuarios");
  const [usuarios, fichas] = await Promise.all([
    sql<(Usuario & { ficha: string | null })[]>`
      select u.id, u.nome, u.email, u.papel, u.ativo, u.colaborador_id, c.nome as ficha
      from usuarios u left join colaboradores c on c.id = u.colaborador_id
      order by u.ativo desc, u.nome`,
    sql<{ id: string; nome: string; usuario_id: string | null }[]>`
      select c.id, c.nome, u.id as usuario_id
      from colaboradores c left join usuarios u on u.colaborador_id = c.id
      where c.ativo or u.id is not null order by c.nome`,
  ]);

  return (
    <>
      <Voltar href="/">Início</Voltar>
      <Titulo>Usuários</Titulo>

      <Cartao className="mb-6 p-0">
        <ul className="divide-y divide-stone-100">
          {usuarios.map((u) => (
            <li key={u.id} className={cn("flex flex-col gap-2 px-4 py-3", !u.ativo && "opacity-60")}>
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">
                    {u.nome} {u.id === eu.id && <span className="text-xs text-stone-500">(você)</span>}
                  </div>
                  <div className="text-xs text-stone-500">{u.email}</div>
                  {u.papel === "operador" && u.ativo && (
                    <div className={cn("text-xs", u.ficha ? "text-stone-500" : "font-medium text-amber-800")}>
                      {u.ficha ? `Ficha: ${u.ficha}` : "Sem ficha ligada: não recebe as ordens da máquina"}
                    </div>
                  )}
                </div>
                {!u.ativo && <Etiqueta cor="cinza">Desativado</Etiqueta>}
                <Etiqueta cor="verde">{NOME_PAPEL[u.papel]}</Etiqueta>
              </div>
              {u.id !== eu.id && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-marca-700">Alterar</summary>
                  <div className="mt-3 flex flex-col gap-3 rounded-lg bg-stone-50 p-3">
                    <div className="flex flex-wrap gap-1">
                      {PAPEIS.map((p) => (
                        <BotaoAcao
                          key={p}
                          acao={mudarPapel.bind(null, u.id, p)}
                          variante={u.papel === p ? "primario" : "secundario"}
                          className="h-8 px-3 text-xs"
                        >
                          {NOME_PAPEL[p]}
                        </BotaoAcao>
                      ))}
                    </div>
                    {u.papel === "operador" && (
                      <LigarFicha
                        acao={ligarFicha.bind(null, u.id)}
                        atual={u.colaborador_id}
                        fichas={fichas.filter((f) => !f.usuario_id || f.usuario_id === u.id)}
                      />
                    )}
                    <TrocarSenha acao={redefinirSenha.bind(null, u.id)} />
                    <BotaoAcao
                      acao={alternarAtivo.bind(null, u.id)}
                      confirmar={u.ativo ? `Desativar ${u.nome}? A pessoa perde o acesso na hora.` : undefined}
                      variante={u.ativo ? "perigo" : "secundario"}
                      className="h-8 px-3 text-xs"
                    >
                      {u.ativo ? "Desativar acesso" : "Reativar acesso"}
                    </BotaoAcao>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      </Cartao>

      <Cartao>
        <h2 className="mb-3 font-semibold">Novo usuário</h2>
        <NovoUsuario acao={criarUsuario} oQueCadaUmFaz={O_QUE_CADA_UM_FAZ} fichas={fichas.filter((f) => !f.usuario_id)} />
      </Cartao>
    </>
  );
}
