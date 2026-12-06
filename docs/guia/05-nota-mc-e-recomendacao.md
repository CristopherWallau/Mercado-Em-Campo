# 5. Nota MC e recomendação

## A ideia em uma frase

**A nota MC diz quem é melhor; o orçamento e o limite de estrangeiros dizem quem pode entrar.** O recomendado é a maior nota entre os que podem entrar.

## Como a nota MC é calculada

A nota vai de 0 a 10 e é a média ponderada de três critérios, cada um também de 0 a 10:

```
Nota MC = 50% Encaixe na função + 37,5% Nível esportivo + 12,5% Adequação ao projeto
```

| Critério | Pergunta que responde | Exemplo |
|---|---|---|
| **Encaixe na função** (50%) | Ele faz o que o time precisa nessa posição? | Um centroavante que pressiona a saída de bola, se o técnico joga assim |
| **Nível esportivo** (37,5%) | Quão bem ele joga? | Gols, desempenho na temporada, nível da liga |
| **Adequação ao projeto** (12,5%) | Faz sentido para o clube agora? | Idade, tempo de contrato, se é para 2027 ou só para este ano |

No código (`src/mc-scores.ts`), os pesos estão como **40 / 30 / 10**. É a mesma proporção: 40 de 80 = 50%, 30 de 80 = 37,5%, 10 de 80 = 12,5%.

### Exemplo: Alerrandro × Mikael

| | Encaixe | Nível | Projeto | Nota MC |
|---|---|---|---|---|
| Alerrandro (titular) | 7,0 | 6,5 | 6,5 | (7,0×40 + 6,5×30 + 6,5×10) ÷ 80 = **6,8** |
| Mikael (CRB) | 7,5 | 7,5 | 8,0 | (7,5×40 + 7,5×30 + 8,0×10) ÷ 80 = **7,6** |

Mikael tem nota maior **e** cabe no orçamento (R$ 13,6 mi de R$ 15 mi). Por isso é o recomendado.

### Quem tem nota revisada

A equipe analisou **três grupos** do Internacional, com cinco nomes cada:

| Titular | Comparado com | Recomendado |
|---|---|---|
| Alerrandro (CA) | Sanabria, Alex Arce, Pedro Raul, Mikael | Mikael |
| Thiago Maia (VOL) | Bruno Henrique, Eric Ramires, Crystopher, Agustín Almendra | Eric Ramires (o contrato de Thiago Maia vai só até dezembro de 2026) |
| Gabriel Mercado (ZAG) | Maripán, João Basso, Messias, Lyanco | Maripán |

Esses 15 jogadores têm os três critérios e uma justificativa em texto (`mcParts` e `mcReasons`). Os demais têm uma nota **simbólica** do catálogo. Quando você troca um desses três titulares, o pódio compara só os cinco nomes do grupo.

Alex Arce, por exemplo, tem nota alta (8,1), mas custa R$ 37,7 mi. Por isso ele aparece em "Não cabem no cenário atual", e não no pódio.

## Como o app decide quem pode entrar

A função `eligibility` (`src/domain.ts`) devolve a lista de **motivos** pelos quais um jogador não pode entrar numa posição. Lista vazia significa que ele pode. Os motivos possíveis são:

| Motivo | Quando acontece |
|---|---|
| Posição incompatível | Ex.: um zagueiro numa vaga de centroavante (cada vaga aceita algumas posições, definidas em `formations.ts`) |
| Já está escalado | O jogador já ocupa outra vaga |
| Acima do orçamento | O custo de contratação é maior que o saldo |
| Limite de estrangeiros | Contratar esse estrangeiro faria o elenco passar do limite |
| País não confirmado na fonte | Não conseguimos confirmar a nacionalidade |

Jogadores que já são do elenco custam **zero**. Só quem vem de fora gasta orçamento e, se for estrangeiro, vaga de estrangeiro.

## Como o pódio é ordenado

A função `recommendations` (`src/domain.ts`) ordena os candidatos por:

1. **Primeiro, quem pode entrar** (sem motivos de bloqueio);
2. depois, **a maior nota MC**;
3. em caso de empate, **o titular atual** fica na frente (não vale trocar por igual);
4. por fim, **o mais barato**.

O 1º colocado viável é o recomendado, e a tela explica com uma frase: *"Recomendação: Mikael. É a maior nota MC entre as opções que cabem no orçamento e no limite de estrangeiros."*

## Por que isso importa para IHC

- **IA explicável:** o usuário vê os critérios, as notas e os pesos no painel "Como a nota MC é calculada?". Ele pode discordar, mas sabe de onde veio a nota.
- **Filtrar não é pontuar:** orçamento e estrangeiros não aumentam nem diminuem a nota. Isso evita confusão do tipo "ele é pior porque é caro?".
- **Motivos por escrito:** quem não pode entrar mostra o motivo em texto, e não só uma cor diferente (acessibilidade, WCAG 1.4.1).

## E se quisermos calcular a nota automaticamente?

Hoje a nota dos três grupos é definida pela equipe. A proposta para automatizar cada critério está na [seção 6](06-valor-de-mercado-e-regressao.md#nota-mc-automática).
