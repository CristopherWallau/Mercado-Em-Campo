# Prova de conceito: recomendação de centroavantes

O objetivo é verificar se uma recomendação de manter, aproveitar o banco ou contratar é explicável e respeita as restrições do Internacional. Não precisamos construir um previsor de preço de mercado para testar essa decisão.

## Recorte

- Clube: Internacional; formação: 4–3–3; vaga: centroavante; horizonte: resultado imediato.
- Grupo inicial: Alerrandro, Sanabria, Carlos Vinícius, Vitor Roque e López.
- Opcionais, até oito no total: Braithwaite, Pedro e Joaquín Freitas.
- Identidade, clube e país vêm do recorte já cadastrado. País não confirmado mantém a contratação bloqueada.
- O titular sempre participa, para que “manter” seja uma decisão possível.
- A escalação do estudo é a inicial desse clube, não a escalação que o usuário editou em outra tela.

## Dados necessários

Um integrante prepara três notas, argumentos e evidências para cada jogador selecionado:

| Critério | Pergunta | Peso inicial |
| --- | --- | --- |
| Encaixe na função | Atende ao papel tático definido para essa vaga? | 40 |
| Avaliação esportiva | Qual o nível demonstrado no período escolhido, contextualizado por minutos e competição? | 30 |
| Custo no orçamento | Quanto do orçamento sobra após o desembolso inicial? | 20 |
| Adequação ao projeto | Disponibilidade e adaptação atendem ao horizonte imediato? | 10 |

As réguas de 0 a 10 estão na tela e no relatório. Definam o papel do centroavante, período e nível exigido antes de preencher. Evitem dar a mesma nota a conceitos diferentes apenas por gostar do jogador. Uma notícia pode fundamentar um argumento, mas não vira automaticamente nota ou preço.

Os pesos são uma hipótese explícita da equipe, não parâmetros calibrados. Eles podem ser alterados antes da rodada. As três notas são necessárias mesmo quando um peso inicial está zerado, porque os cenários podem mudar prioridades. Zero é uma nota válida; dado ausente permanece pendente.

Para jogadores de fora, taxa e despesas iniciais são **hipóteses de custo para testar a decisão**, informadas em R$ milhões. Deixá-las vazias não equivale a zero. O estudo não busca nem reaproveita custos fictícios do catálogo. Para o elenco próprio, o desembolso adicional de contratação é zero; isso não significa salário zero ou jogador sem valor.

## Método `centroavantes-decisao-v1`

1. Verificar completude de notas, argumentos e custos do estudo.
2. Aplicar restrições de posição, país, titularidade, orçamento e estrangeiros usando as regras do app.
3. Calcular a nota de custo: `10 × (1 − desembolso/orçamento)`, limitada a 0–10. Desembolso zero recebe 10; custo positivo com orçamento zero recebe 0 e fica bloqueado.
4. Calcular `Σ(nota × peso) / Σ(pesos)`.
5. Ordenar apenas candidatos viáveis e completos para a recomendação. Notas altas não compensam uma restrição impeditiva.
6. Mostrar todos os empatados no topo. Entre notas iguais na tabela, manter o titular tem precedência e depois é preferido menor desembolso; o relatório continua registrando o empate.

Os valores de mercado, a estimativa histórica gratuita e as referências CIES não entram neste método. O critério econômico expressa preferência por menor desembolso dentro de um limite, não “jogador barato em relação a seu verdadeiro valor”. O orçamento aparece como restrição de viabilidade e também como preferência por preservar recursos; essa escolha é deliberada e deve ser discutida na apresentação.

## Rodada de avaliação

1. O integrante A prepara as notas, argumentos, hipóteses e pesos, sem ver resultados dessa rodada.
2. O integrante B, com nome diferente, lê os mesmos dados e registra uma escolha e justificativa para cada cenário: inicial, orçamento zero, mais orçamento, uma vaga extra de estrangeiro e prioridade tática.
3. Só então o botão **Registrar rodada e revelar resultados** mostra o ranking e a comparação com as escolhas prévias.
4. Discutam cada divergência. Ela pode indicar falha nos dados, nos critérios, nos pesos ou na própria expectativa humana; não deve ser escondida.
5. Exporte o relatório JSON antes de editar. Ele congela entradas, hipóteses, pesos, contexto, escolhas, explicações, restrições, resultados e sensibilidade.

A declaração de avaliação prévia é autorrelatada, sem autenticação da independência entre pessoas. O procedimento depende de aplicação honesta pela equipe. O rascunho é salvo no navegador, separado por conta e clube. As escolhas prévias e resultados da rodada não são preservados após recarregar: exporte o relatório para guardá-los. Mudar um dado encerra a rodada exibida e limpa suas escolhas; rodadas de desenvolvimento não devem ser apresentadas como novas validações independentes.

## O que verificar

- Todos os testes de lógica devem passar: bloqueado fora do topo; nenhum gasto com orçamento zero; aumentar orçamento não cria bloqueio; melhorar uma nota não reduz a nota final.
- A concordância com o integrante B é uma contagem descritiva de escolhas no conjunto do topo. Empates aparecem separadamente.
- A sensibilidade varia cada peso ativo, isoladamente, em −20% e +20%. Registra se o conjunto do topo permanece igual e quem o substitui quando muda. Não há aprovação automática por uma porcentagem arbitrária de estabilidade.
- Resultados muito sensíveis ou argumentos insuficientes pedem revisão. Não ajustem pesos depois de ver a resposta do avaliador e usem a mesma rodada para alegar concordância independente.

Cinco cenários com os mesmos jogadores são relacionados. Esse estudo não mede precisão de preço, retorno financeiro, desempenho futuro nem capacidade de generalizar para outros clubes. Ele fornece evidência inicial de coerência da decisão e utilidade para a equipe. A avaliação humana continua pendente até a equipe preencher e executar uma rodada real; testes de software com fixtures não são resultados de especialistas.

## Roteiro para apresentar

Abra **Estudo piloto**, explique o problema e as hipóteses, mostre os dados dos cinco jogadores e registre as escolhas do segundo integrante. Revele a comparação, abra o cenário sem orçamento e depois o de estrangeiros. Mostre os componentes de cada nota, a análise de sensibilidade e uma divergência, caso exista. Termine abrindo o relatório exportado e explicando o que o estudo permite concluir.

O uso de pesos e da análise de sensibilidade segue uma abordagem de indicadores compostos. A [orientação metodológica do JRC](https://knowledge-for-policy.ec.europa.eu/composite-indicators/toolkit_en/navigation-page/10-step-guide_en/step-8-sensitivity-analysis_en) fundamenta a investigação da sensibilidade; ela não valida os pesos ou as notas escolhidos neste projeto.
