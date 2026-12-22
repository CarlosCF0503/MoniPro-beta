# R8: cabeçalhos de segurança (22/12/2026)

Respostas de `curl -sI` à página inicial e à rota `/saude`, na produção e na homologação, no dia 22/12/2026. Comprovam a correção do risco R8 (páginas sem as proteções recomendadas e versão do servidor exposta) da especificação v7.5, seção 25.

| Arquivo | Ambiente |
|---|---|
| `producao.txt` | https://moni-pro.app.br |
| `homologacao.txt` | https://dev.moni-pro.app.br |

O que conferir:

- Página (Nginx do frontend): `Content-Security-Policy` só com a mesma origem, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` e `Permissions-Policy`.
- API (`/saude`, helmet): os mesmos cabeçalhos de proteção e o limite de 120 pedidos por minuto (`RateLimit-Policy: 120;w=60`).
- Nas duas respostas, `Server: nginx`, sem o número da versão.

Na primeira captura, `/saude` da homologação devolvia a página inicial: o site da homologação no Nginx do servidor, configurado à mão (o `scripts/gerar-nginx.sh` só gera o da produção), não tinha `saude` na lista de prefixos encaminhados ao backend. A rota foi incluída no servidor em 22/12/2026, e `homologacao.txt` é a captura feita depois do ajuste.

Só as linhas `ETag` foram retiradas (identificam a versão do arquivo e não dizem nada sobre segurança). As respostas não têm cookies, tokens nem dados pessoais.
