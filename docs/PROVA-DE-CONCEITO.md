# Prova de conceito: recomendação por posição

O objetivo é verificar se uma recomendação de manter, aproveitar o banco ou contratar é explicável e respeita as restrições do Internacional. Não precisamos construir um previsor de preço de mercado para testar essa decisão.

## Recorte

**Recorte atual da equipe:** há três grupos fixos de cinco jogadores, para Alerrandro, uma reserva de Thiago Maia e a sucessão de Mercado. Veja [GRUPOS-INTER.md](GRUPOS-INTER.md) para a lista exata, regras de titular/referência, orçamento de R$15 milhões, cenários com mais orçamento e fontes. O método atual é `recomendacao-esportiva-v5`, com seis cenários relacionados nesses grupos. O fluxo e as regras abaixo continuam aplicáveis, com a formação e a função fixas por rodada. As configurações anteriores por posição permanecem disponíveis em **Abrir estudos anteriores**.

- Clube: Internacional; formação: 4–3–3; horizonte: resultado imediato. Escolha uma das onze vagas na tela; a posição fica fixa durante cada rodada.
- Centroavante continua como entrada inicial: Alerrandro, Sanabria, Braithwaite, Mikael e Perotti. Os demais centroavantes continuam opcionais.
- Meia inclui Crystopher, do CRB; zagueiro inclui João Basso, do Cuiabá. Para as outras posições, há os atletas do catálogo, ainda sem uma ficha de prospecção da Série B específica.
- Cada rodada usa de cinco a dez candidatos compatíveis com a vaga, incluindo seu titular. Não existe um ranking misturando goleiros, defensores e atacantes.
- Identidade, clube e país vêm do recorte já cadastrado. País não confirmado mantém a contratação bloqueada.
- O titular sempre participa, para que “manter” seja uma decisão possível.
- A escalação do estudo é a inicial desse clube, não a escalação que o usuário editou em outra tela.

## Dados necessários

Um integrante prepara três notas, argumentos e evidências para cada jogador selecionado:

| Critério | Pergunta | Peso inicial |
| --- | --- | --- |
| Encaixe na função | Atende ao papel tático definido para essa vaga? | 40 |
| Avaliação esportiva | Qual o nível demonstrado no período escolhido, contextualizado por minutos e competição? | 30 |
| Adequação ao projeto | Disponibilidade e adaptação atendem ao horizonte imediato? | 10 |

As réguas de 0 a 10 estão na tela e no relatório. Definam o papel da posição, período e nível exigido antes de preencher. A tela oferece orientações por função: criação e progressão para meias; duelos, cobertura e saída de bola para zagueiros, por exemplo. São indicadores a investigar, não uma coleta automática ou uma fórmula validada para converter estatísticas em notas. Evitem dar a mesma nota a conceitos diferentes apenas por gostar do jogador. Uma notícia pode fundamentar um argumento, mas não vira automaticamente nota ou preço.

Os pesos são uma hipótese explícita da equipe, não parâmetros calibrados. Eles podem ser alterados antes da rodada. As três notas são necessárias mesmo quando um peso inicial está zerado, porque os cenários podem mudar prioridades. Zero é uma nota válida; dado ausente permanece pendente.

Os três pesos são normalizados pela própria soma. O orçamento é exclusivamente uma restrição: sobra de dinheiro não recebe nota ou peso. Nos rascunhos antigos, o peso de custo é removido; a proporção entre os pesos de encaixe, esporte e projeto é preservada. Exemplo: 20/40/10 tornam-se 28,57%/57,14%/14,29%. Nenhuma nota esportiva é alterada nessa migração.

Para jogadores de fora, taxa e despesas iniciais são **hipóteses de custo para testar a decisão**, informadas em R$ milhões. Deixá-las vazias não equivale a zero. O estudo não busca nem reaproveita custos fictícios do catálogo. Para o elenco próprio, o desembolso adicional de contratação é zero; isso não significa salário zero ou jogador sem valor.

## Métodos e preservação dos estudos anteriores

Novas rodadas de todos os recortes usam `recomendacao-esportiva-v5`: primeiro os filtros de viabilidade, depois a maior nota esportiva entre quem passa. As versões históricas `centroavantes-decisao-v2`, `posicoes-decisao-v3` e `inter-tres-grupos-v4` incluíam economia na pontuação; seus relatórios mantêm esses métodos e resultados originais. O relatório novo documenta os três critérios, seus pesos normalizados e o papel do custo como filtro. A restrição de estrangeiros desconta a nacionalidade do titular que está saindo; manter um titular acima do limite não vira uma opção viável.

Cada vaga tem seu próprio rascunho e última rodada salva, separados por conta. Notas de encaixe não são copiadas entre funções, mesmo quando o app permite que um meia atue como volante. Trocar a posição encerra a rodada exibida; voltar à posição restaura seu rascunho, e recarregar abre a última vaga escolhida. O rascunho antigo, sem indicação de vaga, continua sendo de centroavante e conserva seus dados. Relatórios exportados anteriormente não são reescritos.

A versão 2 acrescenta **disponibilidade de contratação como restrição**, antes da pontuação. Cada atleta externo pode estar pendente de análise, negociável por hipótese do cenário, suspenso por negociação noticiada ou indisponível para o estudo. Pendente não significa disponível. A análise registra data e motivo; suspensão ou indisponibilidade também exige URL da fonte. Uma hipótese de negociabilidade é identificada como hipótese, não como garantia de mercado. A revisão vence após 30 dias, prazo operacional escolhido para este piloto.

Carlos Vinícius começa suspenso por prudência: o [ge noticiou negociação com o Vasco para 2027](https://ge.globo.com/futebol/times/vasco/noticia/2026/10/28/vasco-negocia-a-contratacao-de-carlos-vinicius-do-gremio-para-2027.ghtml) e a [GZH registrou negativa do Grêmio](https://gauchazh.clicrbs.com.br/esportes/gremio/noticia/2026/11/carlos-vinicius-vai-jogar-no-vasco-o-que-diz-o-gremio-cmwcks5td014o014siab84lw9.html). A revisão é de 17/11/2026. Isso não é um anúncio oficial nem altera seu clube no catálogo. A equipe pode atualizar a situação e fundamentar a revisão. Suspenso ou indisponível nunca entra no topo, mesmo com nota alta e orçamento suficiente; não é necessário inventar custo ou notas para um candidato excluído por esse filtro. Mantê-lo no grupo permite documentar a exclusão sem trocar a amostra.

Rascunhos anteriores preservam avaliações, fontes, custos e proporções dos pesos esportivos, recebendo as regras atuais. A última rodada revelada é salva localmente como relatório e pode ser baixada mesmo após editar ou recarregar. Ao gravar uma rodada de método diferente, o último relatório do método anterior também fica guardado por versão, com botão próprio de download. Rodadas antigas mantêm suas notas, pesos e resultados; não são recalculadas silenciosamente. Compare versões como desenvolvimento do método; uma revisão feita após ver a resposta não é validação independente da mesma rodada. Veja [a reanálise documentada do caso Arce/Alerrandro](REVISAO-METODO-V5.md).

1. Verificar a disponibilidade e sua documentação. Para candidatos não excluídos por disponibilidade, verificar a completude de notas, argumentos e custos do estudo.
2. Aplicar restrições de posição, país, titularidade, orçamento e estrangeiros usando as regras do app.
3. Verificar `taxa + despesas ≤ orçamento`; com orçamento zero, apenas desembolso zero passa. Custo não recebe pontos. Custos desconhecidos continuam pendentes.
4. Calcular `Σ(nota esportiva × peso esportivo) / Σ(pesos esportivos)` usando encaixe, avaliação esportiva e adequação ao projeto.
5. Ordenar apenas candidatos viáveis e completos para a recomendação. Notas altas não compensam uma restrição impeditiva.
6. Mostrar todos os empatados no topo. O titular pode aparecer primeiro entre notas iguais na tabela; isso não decide o empate. Custo não desempata a recomendação esportiva.

Os valores de mercado, a estimativa histórica gratuita e as referências CIES não entram neste método. O objetivo é a maior avaliação esportiva entre os viáveis. A alternativa de custo zero não recebe bônus: se uma contratação cabe no orçamento, atende aos demais filtros e tem nota esportiva maior, ela vence. A nota esportiva não muda ao alterar apenas custo ou orçamento; o que pode mudar é a viabilidade.

## Rodada de avaliação

1. O integrante A prepara as notas, argumentos, hipóteses e pesos, sem ver resultados dessa rodada.
2. O integrante B, com nome diferente, lê os mesmos dados e registra uma escolha e justificativa para cada cenário: inicial, orçamento zero, mais orçamento, uma vaga extra de estrangeiro e prioridade tática. Os três grupos da equipe também têm o cenário combinado de mais orçamento e vaga extra.
3. Só então o botão **Registrar rodada e revelar resultados** mostra o ranking e a comparação com as escolhas prévias.
4. Discutam cada divergência. Ela pode indicar falha nos dados, nos critérios, nos pesos ou na própria expectativa humana; não deve ser escondida.
5. Exporte o relatório JSON antes de editar. Ele congela entradas, hipóteses, pesos, contexto, escolhas, explicações, restrições, resultados e sensibilidade.

A declaração de avaliação prévia é autorrelatada, sem autenticação da independência entre pessoas. O procedimento depende de aplicação honesta pela equipe. O rascunho e a última rodada revelada são salvos no navegador, separados por conta e clube. A tela não restaura a rodada ao recarregar, mas oferece **Baixar última rodada salva**. Exporte relatórios para manter o histórico de mais de uma rodada. Mudar um dado encerra a rodada exibida e limpa suas escolhas; rodadas de desenvolvimento não devem ser apresentadas como novas validações independentes.

## O que verificar

- Todos os testes de lógica devem passar: indisponibilidade tem precedência; bloqueado fora do topo; nenhum gasto com orçamento zero; aumentar orçamento não cria bloqueio; melhorar uma nota não reduz a nota final.
- A concordância com o integrante B é uma contagem descritiva de escolhas no conjunto do topo. Empates aparecem separadamente.
- A sensibilidade varia cada peso ativo, isoladamente, em −20% e +20%. Registra se o conjunto do topo permanece igual e quem o substitui quando muda. Não há aprovação automática por uma porcentagem arbitrária de estabilidade.
- Resultados muito sensíveis ou argumentos insuficientes pedem revisão. Não ajustem pesos depois de ver a resposta do avaliador e usem a mesma rodada para alegar concordância independente.

Os cenários com os mesmos jogadores são relacionados. Esse estudo não mede precisão de preço, retorno financeiro, desempenho futuro nem capacidade de generalizar para outros clubes. Ele fornece evidência inicial de coerência da decisão e utilidade para a equipe. A avaliação humana continua pendente até a equipe preencher e executar uma rodada real; testes de software com fixtures não são resultados de especialistas.

## Roteiro para apresentar

Abra **Estudo piloto**, explique o problema e as hipóteses, mostre os dados dos cinco jogadores e registre as escolhas do segundo integrante. Revele a comparação, abra o cenário sem orçamento e depois o de estrangeiros. Mostre os componentes de cada nota, a análise de sensibilidade e uma divergência, caso exista. Termine abrindo o relatório exportado e explicando o que o estudo permite concluir.

O uso de pesos e da análise de sensibilidade segue uma abordagem de indicadores compostos. A [orientação metodológica do JRC](https://knowledge-for-policy.ec.europa.eu/composite-indicators/toolkit_en/navigation-page/10-step-guide_en/step-8-sensitivity-analysis_en) fundamenta a investigação da sensibilidade; ela não valida os pesos ou as notas escolhidos neste projeto.

## Alternativas mais próximas do orçamento

A PoC conserva as fichas originais de prospecção da Série B e acrescenta os alvos dos três grupos da equipe. O orçamento inicial continua em R$15 milhões; valores não divulgados permanecem em branco. Veja [GRUPOS-INTER.md](GRUPOS-INTER.md) para o recorte atual e [PROSPECCAO-SERIE-B.md](PROSPECCAO-SERIE-B.md) para a pesquisa anterior. O exemplo de R$160 milhões fica restrito a teste de estresse e não é necessário para esses grupos.
