# Política de Segurança — MoniPro

## Como reportar uma falha de segurança

Se você encontrar uma vulnerabilidade (autenticação, autorização, exposição de dado pessoal,
injeção, segredo vazado etc.), **não abra uma issue pública no GitHub**: o repositório é
público. Avise diretamente um dos mantenedores listados em `.github/CODEOWNERS` pelo canal
interno da equipe.

Inclua, se possível, a rota afetada, os passos para reproduzir e o impacto (quais dados ou
ações ficam expostos).

## Prazo de resposta

- Confirmação de recebimento: até 2 dias úteis.
- Avaliação da gravidade e plano de correção: até 5 dias úteis.
- Falha grave já em produção (expõe dado pessoal, permite agir como outro usuário ou mexer em
  pontos, horas ou declarações): a correção passa na frente de qualquer outra tarefa. Se for
  preciso, volte a versão anterior seguindo `docs/operacao/deploy-e-rollback.md`.

## LGPD — incidente com dado pessoal (art. 48)

O MoniPro trata nome, e-mail e matrícula como dados pessoais (RNF-005 do Documento de
Especificação). O atestado enviado no recurso de falta é dado de saúde, um dado sensível (LGPD,
art. 11). Se um incidente expõe esses dados (vazamento, acesso indevido, rota sem
autorização que mostra dados de outro usuário):

1. **Conter:** corrigir ou desligar a rota ou a funcionalidade afetada assim que for
   identificada, voltando a versão anterior se preciso.
2. **Registrar:** o que vazou, quantos usuários, desde quando e como foi identificado. A tabela
   `auditoria` ajuda a reconstruir as ações administrativas do período (declarações,
   disciplinas, faltas, recursos e avaliações).
3. **Avaliar o risco:** um incidente que pode causar dano relevante ao titular (discriminação,
   fraude, dano moral ou material) precisa ser comunicado à ANPD e aos titulares afetados em
   prazo razoável (LGPD, art. 48). A decisão é da equipe responsável pelo projeto, mas o prazo
   é uma obrigação legal.
4. **Evitar que se repita:** acrescentar um teste automatizado que reproduz a falha e registrar
   o caso em `docs/evidencias/`, como foi feito com o incidente do deploy #64.

Este conteúdo é informativo, baseado na Lei nº 13.709/2018, e não é orientação jurídica. Para
uma decisão formal de comunicação à ANPD, consulte o apoio jurídico da instituição.

## Escopo

Esta política cobre o backend (`src/`), o frontend (`Monipro_web/`) e os containers descritos
no `docker-compose.yml` (`db`, `backend` e `frontend`). Não cobre o servidor em si (acesso SSH,
configuração do sistema operacional), que fica com quem administra a infraestrutura.
