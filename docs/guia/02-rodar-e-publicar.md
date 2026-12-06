# 2. Rodar, testar e publicar

## Rodar no seu computador

Requisitos: **Node.js 24** e npm.

```bash
npm ci        # instala as dependências (só na primeira vez)
npm run dev   # abre a interface em http://127.0.0.1:5173
```

O `npm run dev` liga duas coisas ao mesmo tempo:
- a **interface** (Vite), na porta 5173;
- a **API local** (`server/app.mjs`), na porta 5174, que guarda contas e cenários em `.data/mercado.sqlite`.

A pasta `.data/` não vai para o Git. Cada pessoa da equipe tem as próprias contas locais.

Para abrir no celular na mesma rede Wi-Fi: `npm run dev -- --host 0.0.0.0` e acesse `http://IP-DO-COMPUTADOR:5173`.

## Testes

| Comando | O que faz |
|---|---|
| `npm test` | 115 testes automáticos das regras: elegibilidade, orçamento, estrangeiros, desfazer, nota média, estimativa de valor, servidor |
| `npx tsc --noEmit` | Confere os tipos do TypeScript |
| `npm run build` | Confere os tipos e gera o site em `dist/` |
| `npm run test:e2e` | Testes de ponta a ponta no navegador (Playwright) |

Rode `npm test` antes de mandar uma alteração.

## As duas versões do app

O mesmo código roda de dois jeitos:

| | Local (`npm run dev`) | Site publicado (GitHub Pages) |
|---|---|---|
| Onde ficam as contas | Servidor Node + SQLite | No navegador (`localStorage`) |
| Senha | Hash com scrypt no servidor | Hash com PBKDF2 no navegador |
| Quem vê os dados | Quem usa aquele computador | Só aquele navegador |
| Para que serve | Desenvolvimento | Teste com usuários e demonstração |

A troca é feita pela variável `VITE_STATIC=1` no build. Com ela, a função `api()` de `src/auth.tsx` deixa de chamar o servidor e passa a usar `src/local-api.ts`, que imita a API no navegador. O GitHub Pages só serve arquivos estáticos, então não dá para ter servidor lá.

## Como o site vai para o ar

O arquivo `.github/workflows/pages.yml` faz tudo sozinho:

```mermaid
flowchart LR
  A[push na main<br/>ou todo dia às 06:00] --> B[npm ci]
  B --> C[Busca as notícias do dia<br/>npm run news:fetch]
  C --> D[Build estático<br/>VITE_STATIC=1]
  D --> E[Publica no GitHub Pages]
```

- **Quando roda:** a cada push na `main`, todo dia às 06:00 (horário de Brasília) e quando alguém clica em **Run workflow** na aba Actions.
- **Endereço:** https://cristopherwallau.github.io/Mercado-Em-Campo/
- **Se aparecer tela em branco** depois de uma publicação, é cache do navegador: aperte Ctrl+F5.

Para gerar a versão estática no seu computador (no Git Bash do Windows, comece o comando com `MSYS_NO_PATHCONV=1`):

```bash
VITE_STATIC=1 BASE_PATH=/Mercado-Em-Campo/ npx vite build
npx vite preview --port 4173   # abre em http://localhost:4173/Mercado-Em-Campo/
```

## Outros comandos

| Comando | O que faz |
|---|---|
| `npm run news:fetch` | Baixa as manchetes do dia para `public/news-live.json` |
| `npm run data:free` | Atualiza a base aberta de transferências (comparáveis) |
| `npm run db:model` | Gera o banco de exemplo `db/mercado-em-campo.sqlite` |
| `npm run db:diagram` | Gera o diagrama ER a partir do banco |
