import { exigirUsuario } from "@/lib/auth";
import { sql } from "@/lib/db";
import { dinheiroParaCampo } from "@/lib/utils";
import { Assistente, Passo } from "@/components/assistente";
import { Voltar } from "@/components/navegar";
import { Campo, Cartao, Rotulo, Titulo } from "@/components/ui";
import { salvarValorRefeicao } from "../actions";

export default async function ValorRefeicaoPage() {
  await exigirUsuario("valorRefeicao");
  const [{ valor_refeicao }] = await sql<{ valor_refeicao: number }[]>`select valor_refeicao from alimentacao_config where id = 1`;
  return (
    <>
      <Voltar href="/alimentacao">Presença e comida</Voltar>
      <Titulo>Valor da quentinha</Titulo>
      <Cartao className="max-w-xl">
        <Assistente acao={salvarValorRefeicao} textoBotao="Salvar valor" comecarNaConferencia>
          <Passo titulo="Valor" dica="Vale para as marcações daqui para frente. O que já foi marcado fica com o valor que tinha.">
            <Rotulo texto="Valor de cada quentinha (R$)">
              <Campo name="valor" inputMode="decimal" defaultValue={dinheiroParaCampo(valor_refeicao)} autoComplete="off" required />
            </Rotulo>
          </Passo>
        </Assistente>
      </Cartao>
    </>
  );
}
