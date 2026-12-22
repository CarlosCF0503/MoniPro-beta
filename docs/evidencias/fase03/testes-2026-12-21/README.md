# Evidências dos testes da versão em produção (21/12/2026)

Saída dos testes que rodaram na verificação do release develop → main de 21/12/2026 (PR #139, commit `0427972`), o mesmo código publicado na produção nesse dia. Os números citados na seção 24 e no RNF-007 da especificação v7.5 vêm destes arquivos.

## Índice

| Arquivo | O que comprova | Resultado |
|---|---|---|
| `jest-cobertura-ci.txt` | Testes de unidade e de API (Jest e Supertest) com o relatório de cobertura por arquivo | **730 de 730** em 47 suítes; **92,12% das linhas** (2340 de 2540), acima do mínimo de 90% do `jest.config.js` |
| `integracao-postgres-ci.txt` | Testes de integração com PostgreSQL 17 real, criado do zero | **139 de 139** em 22 suítes |
| `e2e-playwright-ci.txt` | Casos de teste de sistema CT-01 a CT-19 no navegador, no computador e no celular | **46 de 46** |

## Execuções de origem

- Quality Gate (testes, cobertura, lint, auditoria e integração): [50945430004](https://github.com/CarlosCF0503/MoniPro-beta/actions/runs/50945430004)
- Testes de ponta a ponta: [50945429985](https://github.com/CarlosCF0503/MoniPro-beta/actions/runs/50945429985)

Os registros do GitHub Actions expiram; estes arquivos guardam a parte de cada registro que mostra os testes e o resultado.

## Observações

- As linhas `"level":50` no meio da saída do Jest são erros provocados de propósito pelos testes (banco fora do ar, erro inesperado simulado), para conferir a resposta da API nesses casos.
- O aviso sobre o `JWT_SECRET` curto é da pilha descartável dos testes de ponta a ponta, que usa um segredo fixo de teste.

## O que foi ocultado

A senha do banco descartável de integração (`***`) e as linhas de propaganda impressas pelo `dotenv`.
