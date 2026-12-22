# Evidências dos testes da versão em produção (22/12/2026)

A pasta manteve o nome da primeira execução guardada aqui, a de 21/12/2026; os arquivos foram trocados pelos da execução de 22/12/2026, a do release #147.

Saída dos testes que rodaram na verificação do release develop → main #147 (commit `23de4e3`, 22/12/2026), o código publicado na produção. Os números citados na seção 24 e no RNF-007 da especificação v7.5 vêm destes arquivos.

## Índice

| Arquivo | O que comprova | Resultado |
|---|---|---|
| `jest-cobertura-ci.txt` | Testes de unidade e de API (Jest e Supertest) com o relatório de cobertura por arquivo | **756 de 756** em 48 suítes; **92,01% das linhas** (2361 de 2566), acima do mínimo de 90% do `jest.config.js` |
| `integracao-postgres-ci.txt` | Testes de integração com PostgreSQL 17 real, criado do zero | **142 de 142** em 22 suítes |
| `e2e-playwright-ci.txt` | Casos de teste de sistema CT-01 a CT-19 no navegador, no computador e no celular | **46 de 46** |

## Execuções de origem

- Quality Gate (testes, cobertura, lint, auditoria e integração): [50968959363](https://github.com/CarlosCF0503/MoniPro-beta/actions/runs/50968959363)
- Testes de ponta a ponta: [50968959412](https://github.com/CarlosCF0503/MoniPro-beta/actions/runs/50968959412)

Os registros do GitHub Actions expiram; estes arquivos guardam a parte de cada registro que mostra os testes e o resultado.

## Versões anteriores

A pasta é atualizada a cada release; as saídas anteriores ficam no histórico do repositório.

| Release | Commit | Unidade e API | Cobertura | Integração | Tela |
|---|---|---|---|---|---|
| #139 (21/12) | `0427972` | 730 (47 suítes) | 92,12% | 139 | 46 |
| #143 (21/12) | `62ffc8c` | 738 (47 suítes) | 92,01% | 142 | 46 |
| #147 (22/12) | `23de4e3` | 756 (48 suítes) | 92,01% | 142 | 46 |

O #143 acrescentou os testes da recusa de disciplina; o #147, o do Aviso de Privacidade em todas as páginas e o de que um aluno não marca falta.

## Observações

- As linhas `"level":50` no meio da saída do Jest são erros provocados de propósito pelos testes (banco fora do ar, erro inesperado simulado), para conferir a resposta da API nesses casos.
- O aviso sobre o `JWT_SECRET` curto é da pilha descartável dos testes de ponta a ponta, que usa um segredo fixo de teste.

## O que foi ocultado

A senha do banco descartável de integração (`***`) e as linhas de propaganda impressas pelo `dotenv`.
