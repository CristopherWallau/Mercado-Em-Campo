# 6. Valor de mercado e regressão hedônica

No MVP, os custos de contratação são **simbólicos**: avaliar centenas de jogadores à mão é inviável. Esta seção explica o que já existe para estimar valores automaticamente e o que propomos para a próxima versão.

A ideia geral: **o sistema calcula, o analista revisa as exceções.** Cada valor passa a ter uma origem visível: *automático*, *revisado* ou *simbólico*.

---

## Camada 1: comparáveis (já existe no código)

É o método que um corretor de imóveis usa: *"apartamentos parecidos neste bairro foram vendidos por tanto"*. No futebol: **jogadores parecidos foram vendidos por tanto.**

Como funciona (`src/free-estimate.ts`, método `historico-br-idade-posicao-v1`):

1. Pega as transferências reais para clubes brasileiros dos **últimos 4 anos**.
2. Mantém só as da **mesma posição** e com **idade parecida** (até 4 anos de diferença na data da operação).
3. Fica com os **15 mais parecidos** (idade mais próxima primeiro e, depois, os mais recentes), um por jogador.
4. **Valor estimado = mediana** das taxas. A **faixa** vai do percentil 25 ao 75.
5. Com **menos de 5 comparáveis**, o app diz "sem dados suficientes" em vez de inventar um número.

**Por que a mediana e não a média?** Uma única venda gigante (ex.: € 18 mi) puxa a média para cima. A mediana é o valor do meio, então não se deixa levar por um caso extremo.

**Exemplo real da base:** centroavantes de 23 a 27 anos têm 24 comparáveis, de € 0,05 mi a € 18 mi.

### Como sabemos se o método é bom: backtest

Não basta o método parecer razoável: é preciso medir o erro. O **backtest** (`freeBacktest`) faz assim:

1. Separa as operações de **2026** como "prova" e usa só as **anteriores** para estimar. É como se estivéssemos em dezembro de 2025, tentando prever as vendas de 2026.
2. Para cada venda de 2026, estima o valor sem olhar para ela e compara com o valor real.
3. Compara com uma **linha de base** ingênua: chutar sempre a mediana de todas as vendas, sem olhar posição nem idade.

| | Erro percentual mediano |
|---|---|
| Linha de base (mediana geral) | 60% |
| **Comparáveis (posição + idade)** | **53%** |

*(59 vendas de 2026 testadas; erro absoluto mediano de € 1,45 mi.)*

O método é melhor que chutar, mas ainda erra bastante. Posição e idade sozinhas não explicam o preço: dois centroavantes de 25 anos podem valer € 1 mi ou € 15 mi dependendo de quanto jogam e de quanto tempo falta de contrato. Daí a camada 2.

---

## Camada 2: regressão hedônica (proposta)

### O que é

"Hedônico" vem da economia: o preço de um produto é a **soma do valor de cada característica** dele. O exemplo clássico é o imóvel: o preço depende de metros quadrados, número de quartos, bairro, vaga de garagem… A regressão hedônica descobre, a partir de vendas reais, **quanto cada característica vale**.

No futebol, as características são: idade, posição, minutos jogados, nível esportivo, tempo de contrato e liga de origem.

### A fórmula

```
log(taxa) = β0
          + β1·idade + β2·idade²
          + β(posição)
          + β3·log(minutos nos últimos 12 meses)
          + β4·nível esportivo
          + β5·meses de contrato restantes
          + β(liga de origem)
```

Cada **β** (beta) é um número que o modelo aprende com as transferências reais. Ele diz o quanto aquela característica empurra o preço para cima ou para baixo.

### Por que cada termo está lá

| Termo | Por quê |
|---|---|
| **log(taxa)** | Preços de jogador vão de € 50 mil a € 20 mi. Com o log, o modelo trabalha com **porcentagens** ("10% mais caro") em vez de valores absolutos, e uma venda gigante não distorce tudo. |
| **idade e idade²** | O valor sobe até o auge (por volta de 24 a 27 anos) e depois cai. Uma reta não descreve isso; o termo ao quadrado faz a curva em formato de "∩". |
| **posição** | Atacantes costumam custar mais que zagueiros com o mesmo desempenho. |
| **log(minutos)** | Quem joga mais vale mais, mas sair de 0 para 500 minutos muda muito mais do que de 2.500 para 3.000. O log captura esse "retorno decrescente". |
| **nível esportivo** | Desempenho por 90 minutos ajustado pela força da liga (o mesmo número da nota MC). |
| **meses de contrato** | Com pouco contrato restante, o clube vendedor tem menos poder: ou vende barato agora, ou perde o jogador de graça depois. |
| **liga de origem** | Vir da Série A, da Série B ou da Argentina muda o preço. |

### Como ler um β

Como o preço está em log, cada β vira uma porcentagem. Um exemplo **ilustrativo** (o modelo ainda não foi treinado):

> Se β5 = 0,02, cada mês a mais de contrato aumenta o preço esperado em cerca de 2%. Um jogador com 24 meses de contrato custaria cerca de 27% a mais que um com 12 meses (e^(0,02×12) ≈ 1,27), tudo o mais igual.

### Como seria usado no app

1. **Treinar** com as transferências do dataset aberto.
2. **Validar com backtest**, igual à camada 1: treinar até 2025 e testar em 2026. Só entra no app se o erro ficar abaixo de um limite definido pela equipe e menor que o dos comparáveis.
3. **Mostrar com transparência:** "R$ 12 mi (faixa de R$ 8 a 16 mi) · estimado automaticamente · 24 comparáveis · confiança média".
4. **Dado de contrato vence a estimativa:** se há multa ou valor publicado, ele define o custo real. Exemplo: o modelo pode dizer que Carlos Vinícius vale menos, mas a multa de R$ 50 mi com o Vasco torna a contratação inviável.

### O que falta para fazer

- **Estatísticas por jogador** (minutos, gols, desempenho). Hoje só o Arce tem estatísticas importadas. É o maior gargalo: precisamos de uma fonte com licença clara (dataset aberto com cobertura do Brasil ou um fornecedor como Opta ou Wyscout).
- **Contratos** (data de término) com fonte.
- Um volume maior de transferências recentes, porque o dataset aberto está pausado.

---

## Nota MC automática

A fórmula da nota MC continua igual (veja a [seção 5](05-nota-mc-e-recomendacao.md)). O que muda é a origem de cada critério:

| Critério | Como calcular automaticamente |
|---|---|
| **Nível esportivo** | Métricas por 90 minutos da posição (mínimo de 900 minutos), multiplicadas pela força da liga (Série A = 1,0; Série B = 0,75…). Vira um **percentil dentro da posição** ("melhor que 80% dos centroavantes") e depois uma nota de 0 a 10. |
| **Encaixe na função** | O clube define o **perfil da função**. Ex.: "centroavante de pressão" = 40% gols + 30% xG + 30% duelos aéreos. O encaixe é a soma ponderada dos percentis do jogador nessas métricas. |
| **Adequação ao projeto** | Regras simples: idade em relação ao auge (23 a 29 anos), meses de contrato, disponibilidade (% dos minutos possíveis que jogou) e necessidade de sucessão. |

**Poucos minutos:** um jogador com 300 minutos e ótimos números pode ter tido sorte. A nota é puxada para a média enquanto há poucos dados:

```
nota = m/(m+900) · percentil + 900/(m+900) · 5        (m = minutos jogados)
```

Com 300 minutos, o percentil pesa só 25%; com 2.700 minutos, pesa 75%.

**Como validar:** calcular a nota automática dos 15 jogadores que a equipe já avaliou e comparar. Se a ordem dos pódios for parecida, o método está calibrado.

**Onde o humano continua:** definir os perfis de função e os pesos, revisar lesões e negociações, e corrigir casos extremos, sempre com a justificativa registrada.

## Plano por fases

| Fase | Entrega |
|---|---|
| MVP (hoje) | 15 notas revisadas pela equipe; o resto simbólico; comparáveis com backtest no código; notícias automáticas |
| Fase 2 | Coleta agendada de elencos e estatísticas; valor por comparáveis visível no app |
| Fase 3 | Nota MC automática com percentis e perfis de função; analista revisa exceções |
| Fase 4 | Regressão hedônica validada por backtest; fornecedor de dados licenciado |
