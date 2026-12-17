# Teste de carga do MoniPro, 17/12/2026

Verifica o requisito de desempenho com muitos usuários: RNF-005 na especificação v7.4 (era o RNF-006, Escalabilidade, na v7.3).

Rodado só numa pilha local e descartável (`docker-compose.e2e.yml`, projeto `monipro-carga`, porta 8090), num computador da equipe (Intel Core Ultra 7, 16 GB, Docker com 22 CPUs).
Nada foi enviado à homologação nem à produção. O script se recusa a rodar fora de `localhost` e de `127.0.0.1`.

## Código testado

| Ramo | Commit | Diferença para a main |
|---|---|---|
| develop | f7e6d15 (PR #130) | Só documentação e `jest.config.js`; o código da API é igual |
| main | e37cc6b (PR #128) | — |

## Como repetir

```
# na raiz do repositório, com o commit que se quer testar
E2E_PORTA=8090 E2E_PORTA_DB=5436 docker compose -p monipro-carga -f docker-compose.e2e.yml -f docs/evidencias/fase03/carga/override.yml up -d --build --wait
node docs/evidencias/fase03/carga/carga.mjs http://127.0.0.1:8090 > saida.json
docker compose -p monipro-carga -f docker-compose.e2e.yml down -v
```

O `override.yml` aumenta os limites de requisições por IP só nessa pilha, porque todos os pedidos saem do mesmo computador. Em produção, valem 120 por minuto por IP.

## Cenários

1. **Navegação:** 50, 100 e 200 usuários abrem a lista de vagas de uma disciplina, com uma pausa média de 1 s entre pedidos, durante 30 s cada.
2. **Login:** 10 e 50 logins seguidos, sem pausa, durante 20 s cada.
3. **Disputa:** 200 alunos pedem inscrição ao mesmo tempo numa vaga de 10 lugares.

## Resultado: develop (f7e6d15), 2026-12-17T17:35:55.951Z

| Cenário | Simultâneos | Pedidos | Por segundo | Mediana (ms) | 95% (ms) | 99% (ms) | Máximo (ms) | Respostas HTTP |
|---|---|---|---|---|---|---|---|---|
| Usuários navegando: lista de vagas (GET /monitorias/:id) | 50 | 1485 | 50 | 16 | 28 | 172 | 209 | 200: 1485 |
| Usuários navegando: lista de vagas (GET /monitorias/:id) | 100 | 2955 | 98 | 14 | 32 | 213 | 272 | 200: 2955 |
| Usuários navegando: lista de vagas (GET /monitorias/:id) | 200 | 5952 | 198 | 15 | 33 | 476 | 580 | 200: 5952 |
| Login sem pausa (POST /auth/login) | 10 | 1641 | 82 | 121 | 145 | 153 | 169 | 200: 1641 |
| Login sem pausa (POST /auth/login) | 50 | 1662 | 83 | 619 | 652 | 664 | 680 | 200: 1662 |
| Inscrição simultânea na mesma vaga (POST /agendamentos) | 200 | 200 | 232 | 604 | 833 | 852 | 853 | 201: 10, 409: 190 |

Vaga conferida no fim: {'capacidade': 10, 'vagas_disponiveis': 0, 'na_fila': 0}.
Gateway: veja `gateway-develop-status.txt`. Não houve nenhuma resposta 5xx.
Backend: nenhum erro em `backend-develop.log`.

## Resultado: main (e37cc6b), 2026-12-17T17:39:17.550Z

| Cenário | Simultâneos | Pedidos | Por segundo | Mediana (ms) | 95% (ms) | 99% (ms) | Máximo (ms) | Respostas HTTP |
|---|---|---|---|---|---|---|---|---|
| Usuários navegando: lista de vagas (GET /monitorias/:id) | 50 | 1494 | 50 | 16 | 31 | 217 | 255 | 200: 1494 |
| Usuários navegando: lista de vagas (GET /monitorias/:id) | 100 | 2988 | 100 | 15 | 31 | 277 | 390 | 200: 2988 |
| Usuários navegando: lista de vagas (GET /monitorias/:id) | 200 | 5955 | 198 | 16 | 35 | 386 | 506 | 200: 5955 |
| Login sem pausa (POST /auth/login) | 10 | 1634 | 82 | 123 | 143 | 152 | 168 | 200: 1634 |
| Login sem pausa (POST /auth/login) | 50 | 1672 | 84 | 607 | 646 | 673 | 5570 | 200: 1672 |
| Inscrição simultânea na mesma vaga (POST /agendamentos) | 200 | 200 | 208 | 655 | 934 | 951 | 953 | 201: 10, 409: 190 |

Vaga conferida no fim: {'capacidade': 10, 'vagas_disponiveis': 0, 'na_fila': 0}.
Gateway: veja `gateway-main-status.txt`. Não houve nenhuma resposta 5xx.
Backend: um erro em `backend-main.log`, às 17:39:01 UTC, durante os 50 logins simultâneos. A verificação de saúde (`/saude`) não recebeu resposta do banco em 3 s e registrou "banco indisponível". No mesmo trecho, um login levou 5,6 s. Isso não se repetiu na develop, que tem o mesmo código da API.

## Leitura

- **Navegação:** com 200 usuários ao mesmo tempo, 95% das respostas saíram em até 35 ms, sem nenhum erro.
- **Login:** é a operação mais pesada, por causa do bcrypt. O sistema atende cerca de 82 a 84 logins por segundo, e com 50 logins simultâneos cada pessoa espera cerca de 0,6 s.
- **Disputa pela vaga:** nos dois ramos, 10 inscrições foram aceitas e 190 recusadas por lotação. Não entrou nenhuma inscrição a mais.
- **Ponto de atenção:** num pico de logins, a verificação de saúde pode passar do limite de 3 s e indicar uma falha falsa. Vale observar isso no monitoramento e repetir o teste na homologação.

## O que foi ocultado

Nada precisou ser ocultado. As contas são fictícias, com e-mails `@carga.invalid`, e o log do backend não registra e-mail, senha nem token. A senha usada pelo script é a mesma das contas fictícias de `docker-compose.e2e.yml` e só vale na pilha local.

## Arquivos

- `carga.mjs`: o script.
- `override.yml`: o aumento dos limites só na pilha local.
- `carga-develop.json` e `carga-main.json`: a saída bruta de cada rodada.
- `gateway-*-status.txt`: a contagem de respostas HTTP no Nginx da pilha.
- `backend-*.log`: o log do backend durante cada rodada.
