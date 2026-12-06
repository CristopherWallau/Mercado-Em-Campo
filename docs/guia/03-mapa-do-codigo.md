# 3. Mapa do código

```
Mercado-Em-Campo/
├── src/                 interface e regras do app (React + TypeScript)
│   └── content/         dados coletados (JSON)
├── public/players/      fotos dos jogadores
├── server/              API local (Node + SQLite)
├── scripts/             coleta de dados e geração do banco
├── tests/               testes automáticos
├── db/                  modelo de banco de dados (schema + SQLite de exemplo)
├── docs/                documentação (este guia está em docs/guia/)
└── .github/workflows/   publicação automática no GitHub Pages
```

## Onde está cada regra

Se você quer mudar alguma coisa, comece por aqui:

| Quero mudar… | Arquivo |
|---|---|
| Quem pode entrar numa posição (orçamento, estrangeiros, posição) | `src/domain.ts`, função `eligibility` |
| A ordem do pódio | `src/domain.ts`, função `recommendations` |
| Fazer, desfazer e restaurar trocas | `src/domain.ts`: `transferPlayer`, `undoLastTransfer`, `resetScenario` |
| As notas MC, os critérios e as justificativas | `src/mc-scores.ts` |
| As posições de cada formação no campo | `src/formations.ts` |
| A lista de clubes e jogadores do catálogo | `src/data.ts` (lê `src/content/official-players.json`) |
| A estimativa de valor por comparáveis | `src/free-estimate.ts` |
| Login, cadastro e chamadas à API | `src/auth.tsx` |
| A API que roda no navegador (site publicado) | `src/local-api.ts` |
| A API local com SQLite | `server/app.mjs` |

## Telas (`src/`)

| Arquivo | Tela |
|---|---|
| `App.tsx` | Estrutura do app, menu, escalação, pódio, diálogos de troca e vaga aberta |
| `PlayerProfile.tsx` | Perfil do jogador |
| `McScoreInfo.tsx` | Painel "Como a nota MC é calculada?" |
| `Market.tsx` | Mercado: busca, filtros, comparação |
| `News.tsx` | Notícias (curadas + manchetes do dia) |
| `Settings.tsx` | Configurações |
| `SquadInsights.tsx` | Profundidade do elenco e destaques |
| `ui.tsx` | Componentes reutilizados (avatar, botões, cartões) |
| `styles.css`, `modern.css` | Visual do app |

Arquivos que começam com `Poc`, `poc-`, `Pricing`, `FreePrices`, `Scouting` e `BulkScouting` são do **Estudo piloto** e das telas de pesquisa de preços. Elas saíram do menu para simplificar o app, mas o código e os testes continuam no projeto.

## Dados (`src/content/`)

| Arquivo | Conteúdo | Gerado por |
|---|---|---|
| `official-players.json` | 88 atletas dos sites oficiais (nome, posição, nascimento, país, foto) | `scripts/import-official.mjs` e `expand-official.mjs` |
| `free-transfers.json` | 384 transferências reais para clubes brasileiros, com valor | `scripts/sync-free-data.mjs` |
| `transfer-research.json` | Pesquisa manual de negócios da janela, com links | `scripts/research-seed.mjs` + `build-research.mjs` |
| `news.json` | Notícias selecionadas pela equipe | `scripts/import-news.mjs` |

As manchetes do dia ficam em `public/news-live.json`. Esse arquivo é gerado no deploy e não vai para o Git.

Os jogadores dos grupos analisados que não estão nos sites oficiais (por exemplo, Mikael, do CRB) estão em `src/mc-scores.ts`, na lista `mcPlayers`. Com eles, o catálogo tem 99 atletas reais.

## Como os dados chegam na tela

```mermaid
flowchart LR
  J[src/content/*.json] --> D[data.ts<br/>catálogo de jogadores]
  M[mc-scores.ts<br/>notas MC] --> R
  D --> R[domain.ts<br/>regras e estado]
  R --> A[App.tsx e telas]
  A -- salvar cenário --> S{VITE_STATIC?}
  S -- não --> API[server/app.mjs<br/>SQLite]
  S -- sim --> LS[local-api.ts<br/>localStorage]
```

O **estado** de uma simulação (`AppState`, em `domain.ts`) guarda: clube, formação, escalação, elenco, orçamento, limite de estrangeiros e o histórico de trocas. Ele é salvo a cada alteração, e é isso que o botão **Exportar cenário** baixa em JSON.

## Testes (`tests/`)

| Arquivo | Testa |
|---|---|
| `domain.test.ts` | Elegibilidade, trocas, formações, estrangeiros |
| `simulation-control.test.ts` | Desfazer, restaurar, limpar, nota média |
| `recommendation.test.ts` | Pódio e recomendação |
| `free-estimate.test.ts` | Estimativa por comparáveis e backtest |
| `server.test.mjs` | Cadastro, login, sessão e cenário na API |
| `poc*.test.ts`, `valuation.test.ts`, `bulk-import.test.ts` | Estudo piloto e pesquisa de preços |
