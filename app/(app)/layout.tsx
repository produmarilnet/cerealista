import { exigirUsuario } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { NOME_PAPEL } from "@/lib/types";
import { MenuLateral, type GrupoMenu } from "@/components/menu";
import { AvisoDeVersaoNova } from "@/components/atualizacao";
import { sair } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();

  const grupos: GrupoMenu[] = [{ itens: [{ href: "/", texto: "Painel", icone: "painel" }] }];

  const equipe: GrupoMenu = { titulo: "Equipe", itens: [] };
  if (pode(usuario.papel, "verColaboradores")) {
    equipe.itens.push({ href: "/colaboradores", texto: "Colaboradores", icone: "colaboradores" });
  }
  if (pode(usuario.papel, "lancarDiarias")) {
    equipe.itens.push({ href: "/colaboradores/lancar-dia", texto: "Lançar o dia", icone: "lancarDia" });
  }
  if (pode(usuario.papel, "verAlimentacao")) {
    equipe.itens.push({ href: "/alimentacao", texto: "Presença e comida", icone: "alimentacao" });
  }
  if (equipe.itens.length > 0) grupos.push(equipe);

  const operacao: GrupoMenu = { titulo: "Operação", itens: [] };
  if (pode(usuario.papel, "operarMaquina")) {
    operacao.itens.push({ href: "/servicos", texto: "Serviço das máquinas", icone: "servicos" });
  }
  if (pode(usuario.papel, "verSetores")) {
    operacao.itens.push({ href: "/setores", texto: "Setores (plantações)", icone: "setores" });
  }
  if (pode(usuario.papel, "verInsumos")) {
    operacao.itens.push({ href: "/insumos", texto: "Insumos", icone: "insumos" });
  }
  if (pode(usuario.papel, "verMaquinas")) {
    operacao.itens.push({ href: "/maquinas", texto: "Máquinas", icone: "maquinas" });
  }
  if (operacao.itens.length > 0) grupos.push(operacao);

  const conta: GrupoMenu = { titulo: "Conta", itens: [] };
  if (pode(usuario.papel, "gerenciarUsuarios")) {
    conta.itens.push({ href: "/usuarios", texto: "Usuários", icone: "usuarios" });
  }
  conta.itens.push({ href: "/minha-conta", texto: "Minha conta", icone: "minhaConta" });
  grupos.push(conta);

  return (
    <div className="min-h-screen">
      <MenuLateral grupos={grupos} nomeUsuario={usuario.nome} papel={NOME_PAPEL[usuario.papel]} sair={sair} />
      <main className="p-4 lg:ml-64 lg:p-8 print:ml-0 print:p-0">
        <div className="mx-auto max-w-5xl print:max-w-none">{children}</div>
      </main>
      <AvisoDeVersaoNova />
    </div>
  );
}
