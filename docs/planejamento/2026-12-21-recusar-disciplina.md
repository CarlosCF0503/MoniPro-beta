# Recusar disciplina

> MoniPro · plano avulso, resposta à análise da especificação v7.4 (item 25)

A disciplina criada por um monitor fica pendente até a coordenação decidir, e a coordenação só podia aprovar ou juntar com uma disciplina existente. Uma disciplina indevida (nome errado ou fora do curso) ficava pendente para sempre. A análise do orientador da especificação v7.4 perguntou como recusar uma disciplina e se o aluno vê as vagas de uma disciplina pendente.

## Situação (registrada em 22/12/2026)

Este plano foi aprovado em 21/12/2026, numa prévia navegável da tela, antes do PR, e ficou guardado só na prévia. Foi registrado aqui em 22/12/2026, com as decisões daquele dia, para que toda funcionalidade do 7º período tenha o plano no repositório.

Implementado no PR #142 e em produção pelo release #143 (21/12/2026). Especificação v7.5: RN-013 e RF-024.

## Ficha

| Item       | Valor                                       |
| ---------- | ------------------------------------------- |
| Origem     | Item 25 da análise do orientador da v7.4    |
| Risco      | Médio (apaga a disciplina e as vagas dela)  |
| Feito em   | 21/12/2026                                  |
| Trilha     | Testes de regra e de integração + revisão   |
| Depende de | Plano 7 (painel da coordenação e auditoria) |

**Prévia da tela** (réplica navegável usada na aprovação, não publicada): aba Disciplinas pendentes do painel, com o botão Recusar e o diálogo do motivo.

## Requisitos para a especificação

- **RN-013 (ajuste):** se o nome for indevido ou não for uma disciplina do curso, a coordenação recusa a disciplina com um motivo; ela e as vagas dela são removidas, o monitor recebe o motivo por e-mail e pode cadastrá-la de novo, para outra revisão. A recusa não é aceita se alguma vaga já tiver inscrição. Os alunos não veem nem se inscrevem nas vagas de uma disciplina pendente.
- **RF-024 (ajuste):** a coordenação aprova a disciplina criada por monitor, a junta com uma existente ou a recusa, com motivo.

## Decisões do time antes de começar (21/12/2026)

- As vagas da disciplina recusada são apagadas, e não escondidas. Nenhum aluno as vê enquanto a disciplina está pendente, então esconder exigiria uma migração sem ganho.
- O nome recusado pode ser cadastrado de novo e volta para a revisão.
- Se alguma vaga já tiver inscrição, a recusa é bloqueada e nada é apagado.

## Modelo de dados

Sem migração. A ação nova da auditoria é texto (`recusar_disciplina`); só o comentário do campo `acao` no `schema.prisma` muda.

## API

| Método | Rota                             | Acesso      | Resposta                                                                                              |
| ------ | -------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------- |
| POST   | `/admin/disciplinas/:id/recusar` | coordenação | 200; 400 motivo fora de 10 a 300 caracteres; 403 aluno ou monitor; 404; 409 aprovada ou com inscrição |

## Telas e arquivos

| Arquivo                                | O que muda                                                               |
| -------------------------------------- | ------------------------------------------------------------------------ |
| `painel.html`, `CSS/painel.css`        | diálogo de recusa com o motivo                                           |
| `JS/painel.js`, `JS/painel/abas.js`    | botão Recusar na aba Disciplinas pendentes, ao lado de Aprovar e Juntar  |
| `src/services/painelService.js`        | recusa numa transação: confere a situação e as inscrições, apaga, audita |
| `src/repositories/painelRepository.js` | remoção da disciplina e das vagas do monitor nela                        |
| `src/services/email/modelos.js`        | e-mail `disciplina-recusada`, com o motivo e o número de vagas removidas |

## Etapas

1. Rota e controlador da recusa, com o motivo validado (10 a 300 caracteres).
2. Serviço: na mesma transação, confere se a disciplina está pendente e se nenhuma vaga tem inscrição; apaga as vagas e a disciplina; grava a auditoria; agenda o e-mail ao monitor.
3. Painel: botão Recusar e diálogo com o motivo; as três ações na mesma linha (no celular, a tabela rola para o lado).
4. Testes de API e de integração; conferência na pilha E2E local e na homologação.

## Testes

- API: recusa com motivo válido; motivo curto ou longo; disciplina aprovada ou com inscrição (409); aluno e monitor (403).
- Integração com PostgreSQL real: a recusa apaga a disciplina e as vagas; com inscrição ou aprovada dá 409; aluno e monitor recebem 403.

## Segurança e LGPD

- Só a coordenação recusa, e cada recusa fica na auditoria, com quem fez e quando.
- Nenhum dado de aluno é apagado: a recusa só é aceita sem inscrições.
