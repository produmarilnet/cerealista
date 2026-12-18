# Instruções do projeto

## Regra principal: sempre commitar e pushar

Terminou a tarefa: `git status` (conferir que nada com senha entra), `git add -A`,
`git commit -m "tipo(escopo): descrição em português"`, `git push`.

## O que é

**Cerealista** — sistema de gestão da operação da cerealista. Sistema próprio, com banco
próprio, separado do PRODUMAR (pedido do dono em 07/12/2026: "pegando a ideia,
colaboradores, alimentação, cadastro de máquinas, todos puxar do sistema produmar").
A base (login, menu, cadastro passo a passo, migrations na partida) veio do Cidade do
Povo, que veio do Recanto. Os cadastros começam vazios: não há ligação com o banco do
PRODUMAR.

**Não há obra.** Tudo o que custa é ligado ao **setor** (`setores`, migration 0001).
**Desde 17/12/2026 cada setor é uma PLANTAÇÃO** (migration 0005, pedido do dono: "Arroz no
Marquinho"): os setores de exemplo foram apagados e o cadastro ganhou cultura, área (ha),
safra, plantio e observações. A tela do setor (`/setores/[id]`) soma tudo o que a
plantação custou — diárias (azuis já entram), comida, máquinas, insumos por tipo e outros
gastos (`setor_gastos`) — com custo por hectare e por saco colhido. A soma mora em
`custosDasPlantacoes` (`lib/setores.ts`). Na interface a palavra é "plantação"; no banco e
no código continua `setor`.

- **Presença** = marcar a comida em `/alimentacao` (no menu: "Presença e comida"): para
  quem tem ficha, lança a quentinha e a diária azul na plantação, igual ao PRODUMAR.
- **Cobrança da máquina** (`maquinas.cobranca`, migration 0005): `hora`, `km`, `hectare`
  (drone, Chupa Cabra), `tonelada` (caminhões; o valor muda com o destino — linhas
  "CAMIL 70,00" nas observações viram botões no lançamento, `precosDasObservacoes`) e
  `percentual` (colheitadeiras: 18% dos sacos colhidos, `sacos_por_graneleiro` 85 na
  CS6090 e 50 na TC 5090). O valor por unidade continua em `valor_hora`. No uso,
  `quantidade` é o que se cobra (h, km, ha, t ou sacos colhidos) e, na colheitadeira,
  `valor_hora` = preço da saca × % (numeric 14,4), para o `custo` gerado seguir
  quantidade × valor_hora. A cobrança é copiada para o uso.
- **Insumos** (`/insumos`, `insumos` + `insumo_movimentos`, view `v_insumos`): semente,
  adubo, ureia, defensivo, combustível e outro. Entrada = compra (valor total ÷
  quantidade); saída = uso na plantação, gravada com o preço médio das compras no dia
  (sem compra, o preço digitado). Saldo pode ficar negativo (aviso de compra faltando).
  **Combustível é só conferência** (pedido do dono, 17/12/2026: a hora da máquina já
  inclui o diesel): a saída dele é abastecimento de máquina (máquina obrigatória, sem
  plantação), fica fora de `custosDasPlantacoes` e da escolha de insumo da plantação
  (`CATEGORIAS_DE_CUSTO` em `lib/insumos.ts`). A ficha do combustível tem a
  "Conferência" do mês: comprado × abastecido × o que cada máquina trabalhou (L/h, km/L…).
  O gasto COMBUSTÍVEL da máquina (`/maquinas/[id]/despesa`) é o mesmo abastecimento:
  pede os litros e o tipo (DIESEL S10 / S500, criados na migration 0007) e grava a saída
  do insumo com a máquina, pelo preço médio das notas — não se digita valor. A ficha da
  máquina lista esses abastecimentos junto com os gastos.

- **Colaboradores** (`/colaboradores`, migration 0002 — ideia das 059, 064, 068, 069, 070
  e 098 do PRODUMAR).
  - Tipos: `diarista` (por dia), `empreiteiro` (serviço fechado em `colaborador_servicos`)
    e `clt` (salário do mês; não ganha diária, nem a da comida).
  - Diária (`colaborador_dias`): um por pessoa por dia. `valor_diaria` é copiado da ficha
    no lançamento; `valor` é coluna gerada (meia = metade). Cores: verde dia todo,
    amarelo meia, **azul** a confirmar (veio da comida), cinza acertado.
  - "Lançar o dia" (`/colaboradores/lancar-dia`): a turma de uma vez, no mesmo setor.
    Lançar por cima de um dia que já existe atualiza e confirma a azul.
  - Vale e acerto: o acerto fecha até uma data (CLT: o mês, com índice único por mês) as
    diárias **confirmadas**, os serviços e os vales; guarda a fotografia da conta.
    **A diária azul não entra no acerto**: fica para o próximo, com aviso. Desfazer o
    acerto (apagar) devolve tudo para "em aberto" (`on delete set null`).
  - Saldo: view `v_colaboradores`.
- **Alimentação** (`/alimentacao`, migration 0003 — ideia das 154, 155 e 157–160).
  - Lista própria de quem come (`alimentacao_pessoas`), ligada ou não a uma ficha
    (`colaborador_id`, único). Valor da quentinha gravado em cada refeição.
  - Marcar a comida pede o setor. Para quem tem ficha, a regra fica em
    `lib/comida-e-diaria.ts` (mesma transação da marcação): lança a diária azul no dia
    e setor; desmarcar tira a azul; trocar o setor move a azul; diária lançada à mão ou
    confirmada não é mexida; **dia de período já acertado (`ate` do acerto) não é
    mexido nem ganha diária nova**.
  - Ligar a pessoa à ficha (no cadastro da pessoa, por nome igual, ou ao cadastrar o
    colaborador com "Come a quentinha?") traz a diária azul da comida dos últimos 7 dias.
  - A azul se confirma na própria lista do dia (Dia todo / Meia / Não trabalhou) e na ficha.
  - "Confirmar quentinhas" monta o recado do WhatsApp com o total por setor.
- **Máquinas** (`/maquinas`, migration 0004 — ideia da Frota, 073 e 132 do PRODUMAR).
  - Controle por horímetro, hodômetro ou nenhum. Leitura atual = a maior marcação
    lançada (view `v_maquinas`).
  - Uso do dia (`maquina_usos`): setor obrigatório, operador (ficha ou nome), horas pelo
    relógio (fim − começo) ou direto. `valor_hora` copiado da ficha; `custo` gerado.
  - Gastos (`maquina_despesas`): combustível com litros e marcação dá a média L/h.
- **Serviço das máquinas** (`/servicos`, migration 0006 — como a OS da Frota do PRODUMAR,
  migrations 025, 075, 094 e 161): INICIAR (máquina, plantação, operador, o que vai
  fazer, horímetro inicial) → PAUSAR / CONTINUAR (`maquina_servico_pausas`, uma aberta
  por vez, com a leitura) → FINALIZAR (horímetro final). Só máquinas com relógio e
  cobradas por hora/km; um serviço aberto por máquina (índice único parcial).
  - Horas = (final − inicial) − o que andou com o serviço pausado (volta − pausa); as
    contas ficam em `lib/servicos.ts`. Toda leitura nova ≥ a última do serviço.
  - Finalizar grava um `maquina_usos` (valor da hora da ficha) na plantação e liga em
    `uso_id`. Apagar o uso depois não reabre o serviço.
  - Papel **operador** (só `operarMaquina`): o painel dele redireciona para `/servicos`,
    vê e mexe só nos serviços que ele abriu (`usuario_id`) ou que são da ficha dele
    (`operador_id`), não vê valores. Admin, financeiro e encarregado iniciam por
    qualquer um (escolhem o operador) e podem apagar serviço aberto por engano.
  - **Ordem** (`maquina_ordens`, migration 0008, pedido do dono em 18/12/2026): o
    encarregado direciona máquina + colaborador → plantação (`/servicos/direcionar`); a
    ordem aparece na tela do operador, que toca em Iniciar e só anota o horímetro
    (`iniciarOrdem`, que cria o serviço e grava `servico_id` na ordem). `servico_id`
    vazio = esperando; serviço apagado devolve a ordem para a espera. Chega no celular
    certo por `usuarios.colaborador_id` (login ↔ ficha, ligado em Usuários).
  - `v_maquinas.leitura_atual` conta as leituras dos serviços e das pausas.

## Papéis

admin (tudo), financeiro (cadastros, vale, acerto, gastos de máquina, compra de insumo,
outros gastos da plantação), encarregado (marca diária, comida, uso de máquina e insumo
na plantação; não vê preço de insumo), operador (só o serviço da máquina pelo celular),
visualizador. Linhas em `lib/permissoes.ts`.

## Teste local

PGlite + pglite-socket (porta 55433, uma conexão só: `DB_MAX_CONEXOES=1`) e
`next dev -p 3108` com `DATABASE_URL=postgres://postgres@127.0.0.1:55433/postgres`.

## Stack e decisões

- Next.js 14 App Router · TypeScript · Tailwind · Postgres puro com o driver `postgres`.
- **Sem Supabase.** Login/sessão em `lib/auth.ts` (cookie `cerealista_sessao`).
  Toda server action começa com `exigirUsuario("permissao")`. Função exportada de
  arquivo `"use server"` vira chamada aberta: consultas auxiliares ficam em `lib/`.
- Migrations em `db/migrations/NNNN_nome.sql`, aplicadas sozinhas na partida do
  container (clicar em Implantar já roda). Nunca editar uma migration já publicada.
- Colunas `date` voltam como texto `AAAA-MM-DD`; `numeric` volta como número.
- Nada de `NEXT_PUBLIC_*`: no EasyPanel o build roda antes das variáveis existirem.
- **Todo cadastro é passo a passo** (`components/assistente.tsx`), com conferência no fim.
  Escolha por botões que pode começar vazia: `components/escolher.tsx`.
- Campo numérico que não é dinheiro: `inputMode="decimal"` **com `voz={false}`** — sem
  isso o `Campo` põe a máscara de reais.
- Interface, código e commits em português. Dono testa no iPhone: campos com
  `text-base` no celular.

## Checagem antes de commitar

`npx tsc --noEmit` precisa passar.
