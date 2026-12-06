# Dados e avaliação automática – Mercado em Campo

No MVP, a maior parte dos valores e das notas é **simbólica**. Só os 15 jogadores dos três casos analisados (Alerrandro, Thiago Maia e Gabriel Mercado, com seus substitutos) têm nota revisada pela equipe. Este documento mostra três coisas:

1. como os dados são coletados hoje;
2. como o valor de mercado e a nota MC podem ser calculados automaticamente;
3. o modelo de banco de dados proposto, com um arquivo pronto para abrir no DBeaver.

---

## 1. Como os dados são pegos hoje

| Dado | Fonte | Como é coletado | Frequência | Onde fica |
|---|---|---|---|---|
| Elenco, posição, nascimento, nacionalidade, foto | Sites oficiais dos clubes | Script lê a página do elenco e o perfil de cada atleta (`scripts/import-official.mjs`, `expand-official.mjs`) | Por janela de transferências | `src/content/official-players.json`, `public/players/` |
| Transferências com valor (comparáveis) | [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets), licença CC0 | Baixa os CSVs públicos e filtra compras de clubes brasileiros com taxa conhecida (`scripts/sync-free-data.mjs`) | Sob demanda (a fonte está com atualização pausada) | `src/content/free-transfers.json` (384 operações) |
| Pesquisa de negócios da janela | ge e sites dos clubes | Curadoria manual, com link de cada evidência (`scripts/research-seed.mjs`) | Por janela | `src/content/transfer-research.json` |
| Notícias do dia | RSS do ge por clube (Google Notícias como reserva) | GitHub Action diário às 06:00 (`scripts/fetch-news.mjs`) | Diária | `public/news-live.json` |
| Notas MC e justificativas | Equipe Mercado em Campo | Análise manual dos três grupos | Sob demanda | `src/mc-scores.ts` |
| Custos de contratação | Equipe (simbólicos) e notícias (ex.: multa do Carlos Vinícius) | Manual | Sob demanda | catálogo do app |
| Contas e cenários | Usuário | Servidor Node + SQLite (local) ou navegador (GitHub Pages) | Em tempo real | `.data/mercado.sqlite` / `localStorage` |

**Regras de coleta já adotadas:**
- Todo dado guarda a fonte (link) e a data em que foi consultado.
- Dado ausente fica vazio; nunca é preenchido com zero.
- As notícias guardam só título, resumo curto, foto e link. A matéria continua no veículo.

---

## 2. Como automatizar a avaliação

A ideia central é: **o sistema calcula, o analista revisa as exceções.** Cada nota e cada valor passa a ter uma origem visível:

- `automática`: calculada pelos dados;
- `revisada`: o analista ajustou e registrou uma justificativa;
- `simbólica`: valor de demonstração do MVP.

### 2.1 Valor de mercado automático

O valor é calculado em duas camadas.

**Camada 1 – comparáveis.** Esta camada já existe em parte no app (método `historico-br-idade-posicao-v1`).

- Busca transferências reais para clubes brasileiros da mesma posição e faixa de idade.
- Valor estimado = mediana das taxas. A faixa vai do percentil 25 ao 75.
- Exige um mínimo de 5 comparáveis. Abaixo disso, o app mostra "sem dados suficientes" em vez de inventar um número.
- O app já faz um backtest dessa camada: estima operações passadas sem usar a própria operação e mede o erro percentual mediano contra uma linha de base (`src/free-estimate.ts`).
- Exemplo real da base (view `v_comparaveis_posicao_idade`): centroavantes de 23 a 27 anos têm **24 comparáveis**, com taxa média de **€ 3,85 mi** (de € 0,05 mi a € 18 mi).

**Camada 2 – ajuste por desempenho e contrato (regressão hedônica).**

```
log(taxa) = β0 + β1·idade + β2·idade² + β(posição) + β3·log(minutos nos últimos 12 meses)
          + β4·nível esportivo + β5·meses de contrato restantes + β(liga)
```

- O modelo é treinado com as transferências do dataset aberto.
- **Validação por backtest:** treina com as janelas antigas e testa na janela mais recente. A métrica é o erro mediano percentual, e só entra em produção se ficar abaixo de um limite definido pela equipe.
- **Saída para o usuário:** "R$ 12 mi (R$ 8–16 mi) · estimado automaticamente · 24 comparáveis · confiança média".
- **Dados contratuais vencem a estimativa.** Quando há multa ou contrato publicado, ele define o custo real. Exemplo: o Carlos Vinícius pode até valer menos pelo modelo, mas a multa de R$ 50 mi com o Vasco torna a contratação inviável.

### 2.2 Nota MC automática

A fórmula atual continua igual. Muda só a origem de cada componente:

```
Nota MC = 50% Encaixe na função + 37,5% Nível esportivo + 12,5% Adequação ao projeto
          (pesos 40 / 30 / 10, tabela metodo_avaliacao, versionada)
```

| Componente | Como calcular automaticamente |
|---|---|
| **Nível esportivo** (37,5%) | Métricas por 90 minutos da posição, com mínimo de 900 minutos, multiplicadas pelo coeficiente de força da liga (Série A = 1,0, Série B = 0,75…). Vira um **percentil dentro da posição**, convertido para a escala de 0 a 10. Com poucos minutos, a nota é puxada para a média: `nota = m/(m+900)·percentil + 900/(m+900)·5`. |
| **Encaixe na função** (50%) | O clube define o **perfil da função** (tabelas `funcao` e `funcao_metrica`). Exemplo: "centroavante de pressão" = 40% gols, 30% xG e 30% duelos aéreos. O encaixe é a soma ponderada dos percentis do jogador nessas métricas. |
| **Adequação ao projeto** (12,5%) | Regras simples e transparentes: idade em relação ao horizonte do clube (pico entre 23 e 29 anos), meses de contrato restantes, disponibilidade (% dos minutos possíveis jogados) e necessidade de sucessão. |

**Por que isso é bom para IHC.** O painel "Como a nota MC é calculada?", que o app já tem, passa a mostrar números calculados e a fonte de cada um. A IA continua explicável: o usuário vê o porquê da recomendação, e não só a nota.

**Onde o humano continua:**
- definir os perfis de função e os pesos;
- revisar lesões, renovação e aceite do clube;
- corrigir casos extremos, sempre com justificativa registrada (`avaliacao_mc.origem = 'revisada'`).

### 2.3 Pipeline (ETL) proposto

```mermaid
flowchart LR
  A[Fontes<br/>sites oficiais · dataset CC0 · RSS · fornecedor licenciado] --> B[Coleta agendada<br/>GitHub Actions / cron]
  B --> C[Área bruta<br/>arquivo original + data]
  C --> D[Normalização<br/>ID estável · casamento de nomes · moeda em R$]
  D --> E[(Banco<br/>jogador · contrato · estatística · transferência)]
  E --> F[Cálculo<br/>percentis · comparáveis · regressão]
  F --> G[(valor_mercado · avaliacao_mc<br/>origem = automática)]
  G --> H[Revisão do analista<br/>exceções com justificativa]
  H --> I[App<br/>pódio · perfil · explicação da nota]
```

Cada execução grava uma linha em `coleta` (fonte, horário, status, quantos registros). Assim dá para provar de onde veio cada número e quando ele foi atualizado.

### 2.4 Limitações e próximos passos

- **Estatísticas por jogador são o gargalo.** Hoje só o Arce tem estatísticas reais importadas. O passo 1 é escolher uma fonte de estatísticas com licença clara: um dataset aberto com cobertura do Brasil ou um fornecedor licenciado (Opta, Wyscout etc.).
- **O transfermarkt-datasets está com atualização pausada.** Ele serve para comparáveis históricos, mas é preciso um plano B para dados atuais.
- **Validação:** comparar as notas automáticas com as notas da equipe nos 15 jogadores já avaliados. Se a ordem do pódio for parecida, o método está calibrado.

| Fase | Entrega |
|---|---|
| MVP (hoje) | 15 jogadores com nota revisada; resto simbólico; notícias automáticas diárias |
| Fase 2 | Coleta agendada de elenco e estatísticas; tabela `coleta`; valor por comparáveis no app |
| Fase 3 | Nota MC automática com percentis e perfis de função; analista revisa exceções |
| Fase 4 | Regressão de valor validada por backtest; fornecedor de dados licenciado |

---

## 3. Modelo de dados (DBeaver)

Arquivos:
- [`db/schema.sql`](../db/schema.sql): o DDL comentado (tabelas, chaves e views).
- [`docs/diagrama-er.pdf`](diagrama-er.pdf) (também em `.svg` e `.html`): o diagrama pronto para apresentar, com tabelas agrupadas por cor, PK/FK/UK, tipos e uma cor por ligação. Para gerar de novo, rode `npm run db:diagram`; ele lê o esquema do próprio banco.
- `db/mercado-em-campo.sqlite`: o banco já populado com os dados reais do app (99 jogadores, 384 transferências, 40 notícias, notas MC). Para gerar de novo, rode `npm run db:model`.

**Como abrir no DBeaver:**
1. **Database → New Database Connection → SQLite**.
2. Em **Path**, escolha `db/mercado-em-campo.sqlite` e clique em **Finish**. Se pedir para baixar o driver, aceite.
3. Expanda **Tables**, clique com o botão direito em **Tables → View Diagram**. O diagrama ER com as relações aparece sozinho.
4. Para testar as views, abra um **SQL Editor**:
   ```sql
   SELECT * FROM v_nota_mc WHERE origem = 'revisada' ORDER BY nota_mc DESC;
   SELECT * FROM v_comparaveis_posicao_idade WHERE posicao = 'CA';
   SELECT titulo, veiculo, publicada_em FROM noticia ORDER BY publicada_em DESC LIMIT 10;
   ```

```mermaid
erDiagram
  fonte ||--o{ coleta : "execuções"
  fonte ||--o{ jogador : "origem"
  liga ||--o{ clube : ""
  liga ||--o{ estatistica_temporada : "força da liga"
  clube ||--o{ contrato : ""
  jogador ||--o{ contrato : ""
  jogador ||--o{ estatistica_temporada : ""
  jogador ||--o{ transferencia : ""
  jogador ||--o{ valor_mercado : ""
  jogador ||--o{ avaliacao_mc : ""
  jogador ||--o{ noticia : "citado em"
  clube ||--o{ noticia : ""
  metodo_avaliacao ||--o{ avaliacao_mc : "versão"
  metodo_avaliacao ||--o{ valor_mercado : "versão"
  funcao ||--o{ funcao_metrica : "perfil"
  funcao ||--o{ avaliacao_mc : ""
  usuario ||--o{ cenario : ""
  clube ||--o{ cenario : ""
  cenario ||--o{ cenario_escalacao : "11 vagas"
  cenario ||--o{ cenario_troca : "histórico"
  jogador ||--o{ cenario_escalacao : ""
```

**Grupos de tabelas:**
- **Proveniência:** `fonte` e `coleta`, que guardam de onde veio cada dado e quando foi atualizado.
- **Cadastro:** `liga`, `clube`, `jogador` e `contrato`. O contrato guarda multa e fim de vínculo, que limitam o custo real.
- **Desempenho:** `estatistica_temporada`, a base do nível esportivo e do encaixe.
- **Mercado:** `transferencia`, os comparáveis, e `valor_mercado`, que fica histórico e com o tipo `simbólico`, `referência externa`, `estimado automático` ou `revisado`.
- **Avaliação:** `metodo_avaliacao` (pesos versionados), `funcao` e `funcao_metrica` (perfis do clube) e `avaliacao_mc` (componentes, nota final e origem).
- **Uso do app:** `usuario`, `cenario`, `cenario_escalacao` e `cenario_troca`. Hoje o cenário é salvo como um JSON único; aqui ele aparece normalizado.

O banco de exemplo traz só um usuário fictício (`exemplo@mercadoemcampo.test`), sem dados de pessoas reais.
