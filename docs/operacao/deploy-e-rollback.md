# Deploy, verificação e rollback

Como uma mudança chega à homologação e à produção, como conferir que deu certo e como voltar
a versão anterior. Dados de acesso ao servidor (endereço, usuário, chaves) não entram neste
repositório, que é público: ficam com quem administra a infraestrutura e, para o GitHub
Actions, nos segredos `ORACLE_HOST`, `ORACLE_USERNAME` e `ORACLE_SSH_KEY`.

## 1. Ambientes

| Branch    | Ambiente    | Endereço                    | Pasta no servidor         | Projeto do compose |
| :-------- | :---------- | :-------------------------- | :------------------------ | :----------------- |
| `develop` | Homologação | https://dev.moni-pro.app.br | `~/moni-pro-beta-develop` | `monipro-dev`      |
| `main`    | Produção    | https://moni-pro.app.br     | `~/moni-pro-beta`         | padrão             |

Cada pasta tem o próprio `.env`, que não é versionado. Os containers são `db` (PostgreSQL),
`backend` e `frontend`, descritos no `docker-compose.yml`.

## 2. Caminho normal

1. A mudança sai de uma branch criada a partir da `develop` e volta por pull request.
2. O merge na `develop` dispara `deploy-develop.yml`. O merge da `develop` na `main` (o PR de
   release) dispara `deploy.yml`.
3. Os dois workflows fazem o mesmo, nesta ordem:
    1. rodam os testes e o lint; se falharem, nada muda no servidor;
    2. atualizam o código no servidor: `git pull` na homologação e
       `git reset --hard origin/main` na produção;
    3. reconstroem as imagens (`docker-compose build`);
    4. aplicam as migrações pendentes (`prisma migrate deploy`) num container descartável;
       se uma migração falhar, o deploy para e os containers em uso continuam no ar;
    5. trocam os containers (`docker-compose up -d`).
4. Mescle um PR de cada vez. Dois merges seguidos disparam deploys simultâneos, e o segundo
   falha ao recriar os containers.
5. Depois de cada release, alinhe a `develop` à `main`, para que o merge do release não fique
   só na `main`:

    ```bash
    git fetch origin
    git push origin origin/main:develop
    ```

## 3. Conferir o deploy

- **GitHub:** aba _Actions_, workflow `Deploy Main` ou `Deploy Develop` verde.
- **Navegador:** abrir o endereço do ambiente e conferir a mudança.
- **Saúde da API:** `GET /saude` responde `200` com `{"status":"ok","banco":"ok",...}`, e
  `503` se o banco não responder em 3 segundos. É a rota que um monitor externo deve consultar.
- **No servidor**, dentro da pasta do ambiente (na homologação, acrescente `-p monipro-dev` a
  cada comando do compose):

    ```bash
    docker ps                                   # containers no ar e há quanto tempo
    docker-compose logs --tail 50 backend       # últimas linhas do backend
    curl -s http://127.0.0.1:3000/saude         # porta do BACKEND_PORT do ambiente
    ```

## 4. Voltar a versão anterior

### 4.1 Pelo GitHub (preferido)

Abra um PR que reverte o merge com problema (`git revert -m 1 <merge>`) e siga o caminho
normal. Ele passa pelos testes e deixa registro no histórico. Use quando a produção ainda
funciona, mesmo que com o defeito.

### 4.2 Direto no servidor (emergência)

Quando a produção está fora do ar e não dá para esperar o CI:

```bash
cd ~/moni-pro-beta
git status                       # ninguém pode ter alteração local sem commit aqui
git log --oneline -5             # achar o último commit bom
git reset --hard <commit-bom>
docker-compose build
docker-compose up -d
```

Depois, corrija na `develop` e faça um release normal. O próximo deploy da `main` faz
`git reset --hard origin/main` e desfaz o passo acima, então a correção precisa estar na
`main` antes disso.

**Migrações não voltam sozinhas.** O `prisma migrate deploy` só avança. Voltar o código
para antes de uma migração funciona quando ela só acrescentou tabelas ou colunas, porque o
código antigo ignora o que é novo. Se a migração apagou ou renomeou algo, voltar o código não
basta: restaure a cópia de segurança (ver `backup-e-segredos.md`, seção 1.5) ou escreva uma
migração nova que corrige o banco. Por isso, apagar ou renomear colunas deve ficar num release
separado, depois que o código já não as usa.

## 5. Antes de mexer no servidor

- Avise a equipe antes de qualquer `git pull`, `reset` ou rebuild manual.
- Rode `git status` e `git diff` na pasta do ambiente: alteração local sem commit some no
  `reset`.
- Mudança feita direto no servidor também precisa entrar no git por PR. Senão, o próximo
  deploy a apaga.
