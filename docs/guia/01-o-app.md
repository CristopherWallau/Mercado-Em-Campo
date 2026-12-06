# 1. O app em 5 minutos

## O problema

Torcedores discutem contratações o tempo todo, mas as informações ficam espalhadas: quanto custa, em que posição joga, se o clube ainda pode contratar estrangeiros e se o jogador é melhor do que o titular atual. Quando um site dá uma "nota", ninguém sabe de onde ela veio.

## Para quem é

- **Torcedor engajado:** acompanha o mercado da bola e joga Cartola ou outro fantasy.
- **Analista amador:** escreve sobre o clube ou participa de grupos de discussão.

Nenhum dos dois tem formação em estatística. Por isso o app precisa **explicar** a recomendação, e não só mostrar um número.

## O que o app faz

O usuário escolhe um time (Internacional, Grêmio, Palmeiras ou Flamengo), monta a escalação e testa trocas. Para cada titular, o app mostra quem pode entrar no lugar dele, em ordem pela **nota MC**, respeitando o **orçamento** e o **limite de estrangeiros**.

Os atletas são reais. Valores, orçamento e a maioria das notas são **simulados**. Isso está explicado na [seção 4](04-de-onde-vem-os-dados.md).

## O fluxo de uma troca

```mermaid
flowchart LR
  A[Escalação<br/>toca no titular] --> B[Perfil<br/>nota MC explicada]
  B --> C[Pódio<br/>substitutos viáveis]
  C --> D[Confirmação<br/>antes → depois]
  D --> A
```

1. **Escalação.** O campo mostra os 11 titulares com a nota de cada um. No topo ficam três cartões: orçamento disponível, estrangeiros no elenco e nota média do time. A formação (4-3-3, 4-5-1, 4-2-3-1 ou 4-4-2) muda com um toque.
2. **Perfil.** Ao tocar num jogador, abre o perfil com a nota MC e o painel **"Como a nota MC é calculada?"**, que mostra os três critérios e os pesos.
3. **Pódio.** O botão **Trocar jogador** abre o pódio de substitutos. O 1º lugar é o **recomendado**: a maior nota entre quem cabe no orçamento e no limite de estrangeiros. Quem não cabe aparece numa lista separada, com o motivo escrito.
4. **Confirmação.** Antes de confirmar, o diálogo mostra o **antes → depois** do orçamento, da nota média e dos estrangeiros. Se algo estoura um limite, o botão fica desabilitado.

Depois da troca, o usuário volta ao campo e pode **desfazer** a última troca, **restaurar** o elenco inicial ou **limpar** a escalação.

## As telas do menu

| Tela | Para que serve |
|---|---|
| **Escalação** | Campo, formação, cartões de status, banco de reservas e profundidade do elenco |
| **Mercado** | Busca e filtros de todos os jogadores (posição, clube, país, idade, custo), favoritos e comparação de até 3 |
| **Notícias** | Manchetes do dia do seu time (atualizadas sozinhas toda manhã) e notícias selecionadas pela equipe |
| **Configurações** | Perfil, senha, time do coração, orçamento e limite de estrangeiros da simulação |

## Detalhes que vale saber

- **Vaga aberta:** se uma posição fica vazia (por exemplo, quando o titular vai para o banco), o botão **+** pergunta se você quer escolher alguém **do elenco** (sem custo) ou **buscar no mercado**.
- **Limite de estrangeiros:** conta o **elenco inteiro**, e não só os titulares. O padrão é 11. Quem já é do elenco não gasta vaga; só contratar um estrangeiro novo gasta.
- **Contas:** no site publicado, a conta e a simulação ficam salvas **no navegador** da pessoa. Rodando localmente, ficam num banco SQLite no computador (veja a [seção 2](02-rodar-e-publicar.md)).
