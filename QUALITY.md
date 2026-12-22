# Manifesto de Qualidade — MoniPro

O portão de qualidade do MoniPro é o workflow
[`.github/workflows/quality-gate.yml`](.github/workflows/quality-gate.yml). Ele roda
sozinho em todo pull request para `main` e `develop`, e a equipe só mescla com o portão
verde. As branches ainda não têm regras de proteção, então o portão não é obrigatório para o
merge (risco R11 da especificação, seção 25).

## Linter (análise estática)

- **ESLint 10** (`eslint.config.js`, base `@eslint/js` recomendada), para o backend
  (Node.js + Express, CommonJS) e para o front (`Monipro_web`, ES modules).
- **Prettier 3** (`.prettierrc.json`) confere a formatação. `eslint-config-prettier`
  impede que as duas ferramentas briguem pelas mesmas regras.
- Comando no CI: `npm run lint` (`eslint . && prettier --check .`). Qualquer erro
  encerra o passo com código de saída diferente de 0 e reprova o PR.

## Suíte de testes automatizados

- **Jest 30** com **Supertest**: `npm run test:cobertura` (`jest --runInBand --coverage`).
  São 48 suítes e 756 testes (em 22/12/2026) de rotas, regras de negócio e módulos do
  front, com o Prisma simulado. Não precisam de banco.
- No mesmo workflow, um segundo job roda `npm run test:int` contra um PostgreSQL 17 de
  verdade, criado vazio a cada execução: migrações, travas de concorrência e
  restrições únicas.
- Os testes de ponta a ponta (Playwright, `e2e.yml`) ficam fora do portão.

## Threshold mínimo de cobertura

O piso fica travado em `jest.config.js` (`coverageThreshold`) e conta todo o `src/`,
menos o `server.js`. Se a cobertura cair abaixo de qualquer um dos valores, o Jest
falha e o PR é reprovado.

| Métrica    | Mínimo | Medido em 22/12/2026 |
| ---------- | -----: | -------------------: |
| Linhas     |    90% |               92,01% |
| Instruções |    90% |               91,41% |
| Ramos      |    78% |               81,55% |
| Funções    |    82% |               82,61% |

O MoniPro não tem componente de IA/ML, então o piso fica acima dos 80% de referência.
Ele foi calibrado um pouco abaixo do valor medido, para que só uma queda real reprove. A saída da última medição fica em
`docs/evidencias/fase03/testes-2026-12-21/`.
O piso sobe quando a cobertura medida sobe e nunca desce sem uma decisão da equipe.

A margem em funções é a menor (0,6 ponto). Quase todas as funções que faltam são dos
repositórios (`src/repositories/`), que os testes unitários simulam e que o `npm run test:int`
exercita contra o PostgreSQL. Essa cobertura não entra na conta do portão, que mede só os
testes unitários. Uma função nova num service ou num controller sem teste já pode reprovar
o PR.

## Outras travas do mesmo portão

- `npm audit --omit=dev --audit-level=high`: bloqueia vulnerabilidades altas e críticas
  nas dependências de produção.
- O relatório de cobertura fica salvo como artefato da execução por 14 dias.
