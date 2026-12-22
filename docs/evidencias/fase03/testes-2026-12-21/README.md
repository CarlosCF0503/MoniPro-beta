# Evidências dos testes da versão em produção (21/12/2026)

Saída dos testes que rodaram na verificação do último release develop → main de 21/12/2026 (PR #143, commit `62ffc8c`), o código publicado na produção nesse dia. Os números citados na seção 24 e no RNF-007 da especificação v7.5 vêm destes arquivos.

## Índice

| Arquivo | O que comprova | Resultado |
|---|---|---|
| `jest-cobertura-ci.txt` | Testes de unidade e de API (Jest e Supertest) com o relatório de cobertura por arquivo | **738 de 738** em 47 suítes; **92,01% das linhas** (2361 de 2566), acima do mínimo de 90% do `jest.config.js` |
| `integracao-postgres-ci.txt` | Testes de integração com PostgreSQL 17 real, criado do zero | **142 de 142** em 22 suítes |
| `e2e-playwright-ci.txt` | Casos de teste de sistema CT-01 a CT-19 no navegador, no computador e no celular | **46 de 46** |

## Execuções de origem

- Quality Gate (testes, cobertura, lint, auditoria e integração): [50957159261](https://github.com/CarlosCF0503/MoniPro-beta/actions/runs/50957159261)
- Testes de ponta a ponta: [50957159176](https://github.com/CarlosCF0503/MoniPro-beta/actions/runs/50957159176)

Os registros do GitHub Actions expiram; estes arquivos guardam a parte de cada registro que mostra os testes e o resultado.

## Versão anterior

A primeira versão desta pasta trazia a verificação do release #139 (commit `0427972`, mesmo dia): 730 testes de unidade e de API com 92,12% das linhas, 139 de integração e 46 de tela. O release #143 acrescentou os testes da recusa de disciplina (8 de unidade e 3 de integração); a saída anterior continua no histórico do repositório.

## Observações

- As linhas `"level":50` no meio da saída do Jest são erros provocados de propósito pelos testes (banco fora do ar, erro inesperado simulado), para conferir a resposta da API nesses casos.
- O aviso sobre o `JWT_SECRET` curto é da pilha descartável dos testes de ponta a ponta, que usa um segredo fixo de teste.

## O que foi ocultado

A senha do banco descartável de integração (`***`) e as linhas de propaganda impressas pelo `dotenv`.
