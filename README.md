# Cerealista

Sistema de gestão da operação da Cerealista. Módulos, com a ideia trazida do PRODUMAR:
**colaboradores** (diárias, vales e acertos), **alimentação** (a quentinha do dia, que já
lança a diária) e **máquinas** (uso por horímetro/hodômetro e gastos) — tudo ligado ao
**setor** onde a pessoa ou a máquina trabalhou.

## Rodar

1. Um Postgres qualquer e a variável `DATABASE_URL` (ver `.env.example`).
2. `npm install`
3. `npm run migrar` — cria as tabelas.
4. `npm run dev` e abra http://localhost:3000 — no primeiro acesso o sistema pede
   para criar o usuário administrador.

## Publicar (EasyPanel)

- Serviço app a partir do repositório, com o `Dockerfile` daqui (o site atende na porta 80).
- Serviço Postgres no mesmo projeto; a URL interna dele vai em `DATABASE_URL`, no Ambiente do app.
- As migrations rodam sozinhas a cada partida do container.
