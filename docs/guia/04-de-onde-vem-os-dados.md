# 4. De onde vêm os dados

## O que é real e o que é simulado

| Dado | Real ou simulado? |
|---|---|
| Nome, posição, nascimento, nacionalidade e foto dos atletas | **Real** (sites oficiais, consultados em 15/11/2026) |
| Transferências usadas como comparáveis | **Real** (dataset aberto, 384 operações) |
| Notícias | **Real** (manchetes do ge, com link para a matéria) |
| Nota MC dos 15 jogadores dos três grupos analisados | **Real**, revisada pela equipe |
| Nota MC dos demais jogadores | **Simbólica** (valor de demonstração) |
| Custo de contratação e orçamento de R$ 15 mi | **Simbólicos**, exceto quando há dado publicado (ex.: multa de R$ 50 mi do Carlos Vinícius) |

O app avisa isso na tela: "Atletas reais · valores simulados".

## As fontes

| Dado | Fonte | Como é coletado | Frequência |
|---|---|---|---|
| Elenco, posição, nascimento, país, foto | Sites oficiais de Inter, Grêmio, Palmeiras e Flamengo | Script lê a página do elenco e o perfil de cada atleta | Por janela de transferências |
| Transferências com valor | [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (licença CC0, uso livre) | Script baixa os CSVs públicos e filtra compras de clubes brasileiros com taxa conhecida | Sob demanda |
| Pesquisa de negócios da janela | ge e sites dos clubes | Manual, com o link de cada evidência | Por janela |
| Notícias do dia | RSS do ge por clube (Google Notícias como reserva) | GitHub Action automático | Todo dia às 06:00 |
| Notas MC | Equipe | Análise dos três grupos | Sob demanda |

## Como cada coleta funciona

### Elencos (`scripts/import-official.mjs`, `expand-official.mjs`)

1. Abre a página de elenco do site oficial de cada clube.
2. Para cada atleta, abre o perfil e lê nome, posição, data de nascimento e nacionalidade.
3. Baixa a foto para `public/players/` (assim o app não depende do site do clube).
4. Grava tudo em `src/content/official-players.json`, com a data da consulta.

Ferramenta usada: [cheerio](https://cheerio.js.org/), que lê HTML como se fosse jQuery.

### Transferências (`scripts/sync-free-data.mjs`)

1. Baixa as tabelas públicas do transfermarkt-datasets.
2. Mantém só compras de clubes brasileiros **com taxa conhecida** (empréstimos sem valor e transferências livres saem).
3. Guarda posição, data de nascimento, data da operação, clubes e valor em euros.
4. Grava em `src/content/free-transfers.json` (hoje são 384 operações, até julho de 2026).

> Esse dataset está com a atualização pausada. Ele serve bem para comparáveis históricos, mas, para dados atuais, seria preciso outra fonte.

### Notícias (`scripts/fetch-news.mjs`)

1. Lê o **RSS** do ge de cada clube (ex.: `ge.globo.com/rss/ge/rs/futebol/times/internacional/`). RSS é um formato público que os portais oferecem justamente para outros sites lerem as manchetes.
2. Descarta notícias de outros esportes (basquete, vôlei, futsal…) e as que não citam o clube.
3. Se o ge não trouxer nada, tenta o RSS de busca do Google Notícias.
4. Marca como "Transferências" as manchetes com palavras como *contratação*, *reforço*, *proposta*, *empréstimo*.
5. Se a manchete cita um jogador do elenco, liga a notícia ao perfil dele.
6. Guarda só título, resumo curto, foto, data e link. **A matéria continua no site do ge.**

Se a coleta falhar, o arquivo do dia anterior é mantido e o app continua funcionando.

## Regras que seguimos

- Todo dado guarda a **fonte** (link) e a **data** da consulta.
- Dado ausente fica **vazio**, nunca é preenchido com zero ou com um valor inventado.
- Valores em moeda estrangeira são convertidos para reais com a cotação registrada.
- Das notícias, guardamos só o mínimo para citar e levar o leitor à fonte.

## Para saber mais

- Como esses dados viram valor de mercado: [seção 6](06-valor-de-mercado-e-regressao.md).
- Como ficariam num banco de dados: [seção 7](07-banco-de-dados.md).
