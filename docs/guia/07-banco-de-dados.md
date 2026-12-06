# 7. Banco de dados

## Hoje e no futuro

- **Hoje**, o app usa arquivos JSON (`src/content/`) para os dados de futebol. O banco SQLite do servidor local guarda só contas e cenários, e o cenário é salvo como um JSON único.
- **O modelo proposto** (`db/schema.sql`) organiza tudo em tabelas, para quando a coleta for automática e houver muitos jogadores. O banco de exemplo `db/mercado-em-campo.sqlite` já vem com os dados reais do app: 99 jogadores, 384 transferências, notícias e notas MC.

## Diagrama

O diagrama completo está em [docs/diagrama-er.pdf](../diagrama-er.pdf) (também em `.svg` e `.html`).

As tabelas estão em seis grupos:

| Grupo | Tabelas | Para que serve |
|---|---|---|
| **Proveniência** | `fonte`, `coleta` | De onde veio cada dado e quando foi atualizado. Toda tabela de dados aponta para uma fonte. |
| **Cadastro** | `liga`, `clube`, `jogador`, `contrato` | Quem é quem. O contrato guarda multa e fim de vínculo, que limitam o custo real. |
| **Desempenho** | `estatistica_temporada` | Minutos, jogos, gols… Base do nível esportivo. |
| **Mercado** | `transferencia`, `valor_mercado` | Comparáveis e o histórico de valores, com o tipo: simbólico, referência externa, estimado automático ou revisado. |
| **Avaliação** | `metodo_avaliacao`, `funcao`, `funcao_metrica`, `avaliacao_mc` | Os pesos (versionados), os perfis de função do clube e cada nota com seus três critérios e sua origem. |
| **Uso do app** | `usuario`, `cenario`, `cenario_escalacao`, `cenario_troca` | Contas e simulações. |

```mermaid
erDiagram
  fonte ||--o{ coleta : "execuções"
  fonte ||--o{ jogador : "origem"
  liga ||--o{ clube : ""
  clube ||--o{ contrato : ""
  jogador ||--o{ contrato : ""
  jogador ||--o{ estatistica_temporada : ""
  jogador ||--o{ transferencia : ""
  jogador ||--o{ valor_mercado : ""
  jogador ||--o{ avaliacao_mc : ""
  metodo_avaliacao ||--o{ avaliacao_mc : "versão"
  funcao ||--o{ funcao_metrica : "perfil"
  funcao ||--o{ avaliacao_mc : ""
  usuario ||--o{ cenario : ""
  cenario ||--o{ cenario_escalacao : "11 vagas"
  cenario ||--o{ cenario_troca : "histórico"
```

## Decisões de modelagem

- **Proveniência em tudo:** cada linha diz a fonte e a data da coleta. Assim dá para responder "de onde veio esse número?".
- **Método versionado:** se mudarmos os pesos da nota MC, as notas antigas continuam ligadas à versão antiga (`metodo_avaliacao`). Nada é sobrescrito sem rastro.
- **Origem da nota:** `avaliacao_mc.origem` diz se a nota é `automatica`, `revisada` ou `simbolica`. Uma nota revisada exige justificativa.
- **Valor histórico:** `valor_mercado` guarda vários valores por jogador ao longo do tempo, em vez de um só campo que é sobrescrito.
- **Sem dados pessoais reais:** o banco de exemplo tem só um usuário fictício (`exemplo@mercadoemcampo.test`).

## Views prontas

| View | Mostra |
|---|---|
| `v_nota_mc` | Nota MC de cada jogador com os três critérios e a origem |
| `v_nivel_esportivo` | Estatísticas por 90 minutos ajustadas pela força da liga |
| `v_comparaveis_posicao_idade` | Quantidade e faixa de valores dos comparáveis por posição e faixa de idade |

## Como abrir no DBeaver

1. **Database → New Database Connection → SQLite**.
2. Em **Path**, escolha `db/mercado-em-campo.sqlite` e clique em **Finish** (aceite baixar o driver, se pedir).
3. Para ver o diagrama: clique com o botão direito em **Tables → View Diagram**.
4. Para testar, abra um **SQL Editor**:

```sql
-- Notas revisadas pela equipe, da maior para a menor
SELECT * FROM v_nota_mc WHERE origem = 'revisada' ORDER BY nota_mc DESC;

-- Comparáveis de centroavante
SELECT * FROM v_comparaveis_posicao_idade WHERE posicao = 'CA';

-- Últimas notícias
SELECT titulo, veiculo, publicada_em FROM noticia ORDER BY publicada_em DESC LIMIT 10;
```

## Gerar de novo

```bash
npm run db:model     # recria db/mercado-em-campo.sqlite a partir de db/schema.sql e dos JSON do app
npm run db:diagram   # recria o diagrama ER lendo o próprio banco
```
