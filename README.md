# MoniPro

Sistema web para agendar, acompanhar e comprovar monitorias acadêmicas. O monitor publica
vagas por disciplina, o aluno se inscreve pelo calendário, os dois confirmam a sessão depois
do horário e a plataforma registra pontos e horas de monitoria.

- Produção: https://moni-pro.app.br (branch `main`)
- Homologação: https://dev.moni-pro.app.br (branch `develop`)

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Como executar localmente](#como-executar-localmente)
- [Testes](#testes)
- [Sessão e segurança](#sessão-e-segurança)
- [Endpoints da API](#endpoints-da-api)
- [Fluxo de trabalho e deploy](#fluxo-de-trabalho-e-deploy)
- [Documentação e evidências](#documentação-e-evidências)

## Funcionalidades

| Código                                         | Funcionalidade                                                                                                                       | Situação  |
| :--------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- | :-------- |
| RF-001, RF-003, RN-002                         | Cadastro de aluno e monitor (uma conta por papel), login e sessão por cookie                                                         | Concluído |
| RF-002, RN-012                                 | Confirmação do e-mail no cadastro                                                                                                    | Concluído |
| RF-004, RN-004                                 | Recuperar a senha por e-mail                                                                                                         | Concluído |
| RF-005, RF-024, RN-013                         | Disciplina criada por monitor: fica pendente até a coordenação aprovar, juntar ou recusar                                            | Concluído |
| RF-006, RF-010, RF-011, RN-015                 | Vagas por disciplina (presenciais ou on-line, das 07:00 às 22:00) e inscrição pelo calendário, com filtros e limite de lugares       | Concluído |
| RF-007                                         | Vaga semanal: até 16 de uma vez, pula a data com conflito; cancelar esta e as próximas                                               | Concluído |
| RF-008, RN-005                                 | Editar uma vaga ativa                                                                                                                | Concluído |
| RF-009, RF-028, RN-001                         | Cancelar vaga ou inscrição até 24 h antes, com as exceções da RN-001                                                                 | Concluído |
| RF-012, RN-010                                 | Lista de espera nas vagas lotadas, com inscrição automática quando abre um lugar                                                     | Concluído |
| RF-013                                         | Adicionar à agenda: arquivo .ics gerado no navegador, com alarme 1 h antes                                                           | Concluído |
| RF-014, RN-006                                 | Avisos por e-mail ao aluno (inscrição, vaga alterada ou cancelada, lembrete, lugar aberto)                                           | Concluído |
| RF-015, RF-029, RN-003, RN-007                 | Presença confirmada pelos dois lados, finalização da monitoria, pontos (monitor +10, aluno +2) e horas                               | Concluído |
| RF-016, RF-030, RN-011                         | Faltas marcadas pelo monitor (3 em 30 dias bloqueiam por 7 dias) e pedido de revisão com atestado                                    | Concluído |
| RF-017, RF-026, RN-008                         | Avaliação da monitoria (1 a 5), resumo sem nome para o monitor e moderação                                                           | Concluído |
| RF-018                                         | Perfil do aluno e do monitor, com as inscrições, as vagas, as faltas, as horas e as avaliações                                       | Concluído |
| RF-019                                         | Extrato de pontos e ranking de monitores por disciplina e semestre                                                                   | Concluído |
| RF-020, RF-021                                 | Declaração de horas do monitor, por semestre, com verificação pública pelo código                                                    | Concluído |
| RF-022, RF-023, RF-025, RF-031, RF-032, RN-009 | Painel da coordenação: indicadores, monitores, assinatura e revogação de declarações, faltas, pedidos de revisão e registro de ações | Concluído |
| RF-027, RN-014                                 | Exclusão da própria conta (anonimização) e prazos de guarda dos dados (LGPD)                                                         | Parcial   |
| RN-016                                         | O monitor não se inscreve na própria vaga, nem pela conta de aluno                                                                   | Concluído |

A RN-014 está parcial porque a rotina de retenção (`scripts/retencao.js`) ainda não roda automaticamente no servidor.

Os códigos desta tabela e dos comentários do código seguem a numeração da especificação v7.5 (RN-001 a RN-016, RF-001 a RF-032). Os planos em `docs/planejamento/` usam a numeração da época.
A assinatura e a revogação das declarações são feitas pelo painel; o script
`scripts/certificados.js` continua para emergências.

### Páginas (`Monipro_web/`)

| Página                                                           | Uso                                                                        |
| :--------------------------------------------------------------- | :------------------------------------------------------------------------- |
| `index.html`                                                     | Login                                                                      |
| `escolha_cadastro.html`, `cadastro.html`, `confirmar_email.html` | Cadastro de aluno ou monitor e confirmação do e-mail                       |
| `redefinir_senha.html`                                           | Nova senha a partir do link enviado por e-mail                             |
| `base.html`                                                      | Página inicial depois do login                                             |
| `escolha_disciplina.html`, `cadastro_disciplina.html`            | Lista de disciplinas com busca e cadastro de uma nova (monitor)            |
| `marcar_monitoria.html`                                          | Calendário e lista de vagas: inscrição (aluno) e criação de vaga (monitor) |
| `perfil_aluno.html`, `perfil_monitor.html`                       | Perfil de cada papel: inscrições, vagas, confirmação, pontos e horas       |
| `ranking.html`                                                   | Ranking de pontos por disciplina e semestre                                |
| `painel.html`                                                    | Painel da coordenação (entrada pelo login com `?perfil=coordenacao`)       |
| `certificado.html`                                               | Declaração de horas para imprimir                                          |
| `verificar.html`                                                 | Conferência pública de uma declaração pelo código de verificação           |
| `privacidade.html`                                               | Aviso de privacidade (LGPD)                                                |

## Arquitetura

- **Backend:** Node.js 22, Express 5 e Prisma 7 (adaptador `pg`) sobre PostgreSQL 17. O código
  fica em `src/`, dividido em `routes` → `controllers` → `services` → `repositories`. Os
  esquemas de entrada ficam em `schemas` (Zod, que descarta os campos não declarados), e o
  tratador de erros é central (`middlewares/tratadorDeErros.js`). Os logs são estruturados,
  com pino.
- **Frontend:** HTML, CSS e JavaScript sem framework, servidos por Nginx sem root
  (`Monipro_web/Dockerfile`). O JavaScript usa ES modules: cada página carrega
  `JS/config.js` (script comum, gerado no servidor) e o módulo da tela
  (`<script type="module">`), que importa o que usa, como `chamadaApi()` e `escaparHtml()` de
  `JS/api.js` e `showToast()` de `JS/toast.js`. Nada é compartilhado por variável global. As
  telas maiores ficam divididas em módulos nas pastas `JS/marcar/`, `JS/perfil/`, `JS/painel/` e
  `JS/disciplina/`.
- **Banco:** migrações versionadas em `prisma/migrations/`. As regras que dependem de
  concorrência (capacidade da vaga, inscrição duplicada, confirmação de presença) rodam em
  `$transaction` com trava de linha.
- **Infraestrutura:** Docker Compose com os serviços `db`, `backend` e `frontend` numa VM da
  Oracle Cloud, atrás de um Nginx com TLS (Let's Encrypt), CSP e HSTS. Produção e
  homologação têm bancos separados.

## Como executar localmente

Pré-requisitos: Node.js 22 (o mesmo do CI e da imagem Docker) e Docker.

1. Copie `.env.example` para `.env` e preencha ao menos `DATABASE_URL` e `JWT_SECRET`. O
   próprio `.env.example` explica cada variável. Use um banco **local**, nunca o de
   homologação nem o de produção.
2. Instale as dependências com `npm ci`. O `postinstall` gera o Prisma Client.
3. Aplique as migrações com `npx prisma migrate dev`. Se quiser dados fictícios, rode
   `npm run seed` com `SEED_AMBIENTE=local` e `SEED_SENHA` definidos.
4. Suba a API com `npm run dev` (recarrega ao salvar) ou `npm start`. Ela responde na porta
   3000, e `GET /saude` confere se o banco está acessível.

Com Docker, `docker compose up --build` sobe o banco, o backend (porta 3000) e o frontend
(porta 8080) a partir do `.env`. A imagem do backend roda sem root (usuário `node`), só com as
dependências de produção, e tem `HEALTHCHECK` em `/saude`.

Sem `SMTP_HOST` no `.env`, nenhum e-mail sai: o backend só registra no log o e-mail que seria
enviado, com o link.

## Testes

| Comando                  | O que roda                                                                                                               |
| :----------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| `npm test`               | Testes unitários e de API (Jest + Supertest), com o banco simulado                                                       |
| `npm run test:cobertura` | Os mesmos testes com relatório de cobertura em `coverage/`. Falha se a cobertura cair abaixo do piso de `jest.config.js` |
| `npm run test:int`       | Integração com um PostgreSQL real: migrações do zero, concorrência, restrições únicas e sessão                           |
| `npm run test:e2e`       | Casos CT-01 a CT-19 no navegador (Playwright), no computador e no celular                                                |
| `npm run lint`           | ESLint e Prettier                                                                                                        |

O `test:int` exige `DATABASE_URL_INTEGRACAO` apontando para um banco local cujo nome termine
em `_integracao`, e recusa qualquer outro. Exemplo com Docker:

```bash
docker run -d --name monipro-int -p 5434:5432 -e POSTGRES_USER=monipro \
  -e POSTGRES_PASSWORD=integracao -e POSTGRES_DB=monipro_integracao postgres:17
DATABASE_URL_INTEGRACAO=postgres://monipro:integracao@localhost:5434/monipro_integracao npm run test:int # pragma: allowlist secret
```

O `test:e2e` roda contra uma pilha descartável (Postgres com SSL, backend, frontend e um
gateway Nginx, como no servidor):

```bash
docker compose -f docker-compose.e2e.yml up -d --build --wait
npx playwright install chromium   # só na primeira vez
npm run test:e2e
docker compose -f docker-compose.e2e.yml down -v
```

## Sessão e segurança

- **Sessão:** o login grava um cookie `httpOnly`, `Secure` e `SameSite=Strict` com validade de
  2 horas. O token não fica acessível ao JavaScript da página. Sair (`POST /auth/sair`)
  incrementa `versao_token` do usuário, o que invalida todas as sessões abertas, inclusive
  uma cópia roubada do cookie. Trocar a senha tem o mesmo efeito.
- **Senhas:** bcrypt (módulo nativo), com política de tamanho mínimo e limite de 72 bytes,
  porque o bcrypt ignora o que passa disso (letra acentuada conta como 2). O login leva o mesmo
  tempo para e-mail existente ou não.
- **Defesas:** Helmet, CORS restrito às origens de `ALLOWED_ORIGINS`, limite global de
  requisições e limite extra em `/auth`. Os identificadores aparecem mascarados nos logs. O
  frontend escapa todo dado vindo da API antes de inserir no HTML (`escaparHtml`). Um id
  inválido na URL responde 404, antes de chegar ao banco.
- **Banco:** conexão com SSL e validação da CA (`DB_CA_CERT`).
- **LGPD:** a exclusão da conta anonimiza os dados pessoais, e `scripts/retencao.js` aplica
  os prazos de retenção (só simula, a não ser que receba `--aplicar`).
- **Declarações de horas:** `scripts/certificados.js --revogar CODIGO --motivo "..."` revoga uma
  declaração (só simula sem `--aplicar`), grava a data e o motivo e registra no log.
- **Coordenação:** `scripts/criar-coordenador.js --nome "..." --email ... --matricula N` cria a
  conta da coordenação (só simula sem `--aplicar`), já com o e-mail confirmado, e manda um
  convite por e-mail com o link "Defina sua senha" (48 horas, uso único). Nenhuma senha passa
  pelo terminal. `--email ... --reenviar-convite` manda outro; a própria pessoa também pode pedir
  um link em "Esqueci minha senha". A coordenação entra por `/coordenacao` (ou pelo link "Acesso
  da coordenação" no rodapé do login). O cadastro público não cria coordenador.
- **Segredos:** ficam só no `.env` de cada servidor, que não é versionado. O roteiro de troca
  está em `docs/operacao/backup-e-segredos.md`.
- **Cópias de segurança:** `scripts/backup-banco.sh` faz o `pg_dump` e cifra a saída com GPG
  (chave pública no servidor, privada fora dele), sem gravar a cópia em texto aberto.

## Endpoints da API

Todas as rotas exigem sessão, exceto as marcadas como públicas. "Monitor" e "coordenação"
indicam rota restrita a esse papel.

| Método | Caminho                                | Descrição                                                                    |
| :----- | :------------------------------------- | :--------------------------------------------------------------------------- |
| GET    | `/saude`                               | Situação da API e do banco (pública)                                         |
| POST   | `/auth/cadastro`                       | Cria a conta e envia o link de confirmação do e-mail (pública)               |
| POST   | `/auth/login`                          | Entra e grava o cookie de sessão (pública)                                   |
| GET    | `/auth/sessao`                         | Dados da sessão atual                                                        |
| POST   | `/auth/sair`                           | Encerra todas as sessões do usuário                                          |
| POST   | `/auth/senha/esqueci`                  | Envia o link para redefinir a senha (pública)                                |
| POST   | `/auth/senha/redefinir`                | Grava a senha nova a partir do link (pública)                                |
| POST   | `/auth/email/confirmar`                | Confirma o e-mail a partir do link (pública)                                 |
| POST   | `/auth/email/reenviar`                 | Reenvia o link de confirmação (pública)                                      |
| POST   | `/auth/email/corrigir`                 | Corrige o e-mail de uma conta ainda não confirmada (pública)                 |
| GET    | `/disciplinas`                         | Lista as disciplinas                                                         |
| POST   | `/disciplinas`                         | Cadastra uma disciplina, pendente até a coordenação revisar (monitor)        |
| GET    | `/disciplinas/:id/ranking`             | Ranking de pontos da disciplina                                              |
| POST   | `/monitorias`                          | Cria uma vaga, ou uma série semanal com `repeticao` (monitor)                |
| GET    | `/monitorias/:idDisciplina`            | Vagas de uma disciplina; filtros opcionais `periodo`, `monitor` e `livres=1` |
| GET    | `/monitorias/monitor/agendamentos`     | Inscrições nas vagas do monitor                                              |
| PATCH  | `/monitorias/:id`                      | Edita uma vaga ativa (monitor)                                               |
| PUT    | `/monitorias/:id/cancelar`             | Cancela uma vaga (monitor)                                                   |
| PUT    | `/monitorias/:id/cancelar-proximas`    | Cancela esta vaga e as próximas da mesma série semanal (monitor)             |
| POST   | `/monitorias/:id/espera`               | Entra na lista de espera de uma vaga lotada                                  |
| PATCH  | `/monitorias/:id/finalizar`            | Registra o término da sessão (monitor)                                       |
| POST   | `/agendamentos`                        | Inscreve o aluno numa vaga                                                   |
| GET    | `/agendamentos`                        | Inscrições do usuário                                                        |
| DELETE | `/agendamentos/:id`                    | Cancela uma inscrição (RN-001) ou sai da lista de espera                     |
| PATCH  | `/agendamentos/:id/presenca`           | O aluno confirma que a sessão aconteceu                                      |
| PATCH  | `/agendamentos/:id/concluir`           | O monitor confirma a presença do aluno (monitor)                             |
| PATCH  | `/agendamentos/:id/ausencia`           | O monitor marca que o aluno faltou (monitor)                                 |
| POST   | `/agendamentos/:id/recurso`            | O aluno pede revisão da falta com comprovante (aluno)                        |
| POST   | `/agendamentos/:id/avaliacao`          | O aluno avalia a monitoria de 1 a 5, com comentário opcional (aluno)         |
| GET    | `/perfil`                              | Dados do perfil                                                              |
| GET    | `/perfil/agendamentos`                 | Inscrições exibidas no perfil                                                |
| GET    | `/perfil/monitorias`                   | Vagas exibidas no perfil do monitor                                          |
| GET    | `/perfil/restricao`                    | Bloqueio de novas inscrições por faltas (ou `null`)                          |
| GET    | `/perfil/avaliacoes/resumo`            | Média, distribuição e comentários sem nome (monitor)                         |
| DELETE | `/perfil`                              | Exclui (anonimiza) a conta, com confirmação da senha                         |
| GET    | `/pontos/extrato`                      | Extrato de pontos do usuário                                                 |
| GET    | `/certificados/elegibilidade`          | Horas do semestre e se a declaração pode ser emitida (monitor)               |
| GET    | `/certificados`                        | Declarações emitidas (monitor)                                               |
| POST   | `/certificados`                        | Emite a declaração do semestre (monitor)                                     |
| GET    | `/certificados/:codigo`                | Abre uma declaração                                                          |
| GET    | `/certificados/verificar/:codigo`      | Confere a situação de uma declaração (pública)                               |
| GET    | `/admin/resumo`                        | Indicadores e gráficos do semestre (`periodo` opcional) (coordenação)        |
| GET    | `/admin/monitores`                     | Uma linha por monitor com vaga no semestre (coordenação)                     |
| GET    | `/admin/auditoria`                     | Últimas ações registradas no painel (coordenação)                            |
| GET    | `/admin/certificados`                  | Declarações para assinar (`situacao=pendente`) ou assinadas (coordenação)    |
| GET    | `/admin/certificados/:id/sessoes`      | Sessões guardadas na declaração, para conferir (coordenação)                 |
| POST   | `/admin/certificados/:id/assinar`      | Assina a declaração e avisa o monitor (coordenação)                          |
| POST   | `/admin/certificados/:id/revogar`      | Revoga com motivo e avisa o monitor (coordenação)                            |
| GET    | `/admin/disciplinas`                   | Pendentes de revisão, com a aprovada mais parecida (coordenação)             |
| POST   | `/admin/disciplinas/:id/aprovar`       | Publica a disciplina para os alunos (coordenação)                            |
| POST   | `/admin/disciplinas/:id/mesclar`       | Junta com uma aprovada; vagas e pontos passam para ela (coordenação)         |
| POST   | `/admin/disciplinas/:id/recusar`       | Recusa com motivo; a disciplina e as vagas dela são removidas (coordenação)  |
| GET    | `/admin/faltas`                        | Faltas do semestre, inscrições sem presença e bloqueados (coordenação)       |
| POST   | `/admin/agendamentos/:id/falta`        | Marca a falta, sem o prazo de 7 dias do monitor (coordenação)                |
| POST   | `/admin/agendamentos/:id/anular-falta` | Anula a falta com justificativa (coordenação)                                |
| GET    | `/admin/recursos/:id/arquivo`          | Comprovante de um pedido de revisão de falta (coordenação)                   |
| POST   | `/admin/recursos/:id/aceitar`          | Aceita o pedido e anula a falta (coordenação)                                |
| POST   | `/admin/recursos/:id/recusar`          | Recusa o pedido com motivo (coordenação)                                     |
| GET    | `/admin/avaliacoes`                    | Comentários do semestre, visíveis e ocultos (coordenação)                    |
| POST   | `/admin/avaliacoes/:id/ocultar`        | Oculta o comentário; a nota sai da média (coordenação)                       |
| POST   | `/admin/avaliacoes/:id/reexibir`       | Mostra o comentário de novo (coordenação)                                    |

Um prefixo novo na API também precisa entrar no Nginx do servidor (homologação e produção) e
em `e2e/pilha/gateway.conf`. Sem isso, o caminho cai no frontend.

## Fluxo de trabalho e deploy

1. Cada mudança sai de uma branch criada a partir da `develop` e volta por pull request.
2. Em todo PR para `develop` ou `main`, o CI roda os testes com cobertura, o lint, a
   auditoria de dependências de produção (barra vulnerabilidades altas e críticas), a
   integração com PostgreSQL real e os testes E2E (`.github/workflows/`).
3. O merge na `develop` publica a homologação (`deploy-develop.yml`). O merge da `develop` na
   `main` publica a produção (`deploy.yml`).
4. Os dois deploys repetem os testes e o lint, reconstroem as imagens e aplicam as migrações
   (`prisma migrate deploy`) antes de trocar os containers. Se uma migração falhar, os
   containers em uso não são trocados.

Mescle um PR de cada vez. Dois merges seguidos na `develop` disparam deploys simultâneos, e o
segundo falha ao recriar os containers.

## Documentação e evidências

Em vigor (descrevem o sistema como ele está hoje):

- `README.md`: este arquivo.
- `QUALITY.md`: o portão de qualidade, o piso de cobertura e os números medidos.
- `SECURITY.md`: como reportar uma falha de segurança e o que fazer num incidente com dado
  pessoal (LGPD).
- `docs/operacao/deploy-e-rollback.md`: deploy, conferência e como voltar a versão anterior.
- `docs/operacao/backup-e-segredos.md`: cópias de segurança cifradas e troca de segredos no
  servidor.

Registro histórico (valem para a data em que foram escritos):

- `docs/planejamento/`: planos de cada funcionalidade e das reescritas de tela, com as decisões
  tomadas. Todos já foram entregues.
- `docs/evidencias/`: registro de cada fase, com testes, DAST, LGPD, deploy e o incidente do
  deploy #64.

O Documento de Especificação do Projeto Integrador (requisitos, regras de negócio, casos de
teste e decisões) é entregue à parte, fora do repositório.
