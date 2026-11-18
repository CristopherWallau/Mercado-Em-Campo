# Análise da rodada corrigida — 17/11/2026

O arquivo enviado registra o método **centroavantes-decisao-v2**, orçamento inicial de **R$ 15 milhões**, limite de **3 estrangeiros** e cinco jogadores. É a rodada corrigida de disponibilidade; ainda não é o cenário de estresse com orçamento de R$ 160 milhões e limite de quatro estrangeiros.

## Conferência dos resultados

Recalculei os cinco cenários e as oito variações de peso usando a configuração exportada e a data da rodada (2026-11-17). As notas, componentes, desembolsos, restrições, líderes e concordâncias reproduzem os valores do arquivo, com tolerância numérica de 0,00000001. Essa conferência verifica consistência do arquivo com a implementação, não a veracidade das avaliações esportivas ou dos custos assumidos.

| Cenário | Orçamento (R$ mi) | Limite de estrangeiros | Opções viáveis | Recomendação |
| --- | ---: | ---: | --- | --- |
| Cenário inicial | 15 | 3 | Alerrandro | Alerrandro |
| Sem orçamento para contratar | 0 | 3 | Alerrandro | Alerrandro |
| Mais orçamento | 30 | 3 | Alerrandro | Alerrandro |
| Uma vaga extra de estrangeiro | 15 | 4 | Alerrandro, Sanabria | Alerrandro |
| Prioridade ao encaixe tático | 15 | 3 | Alerrandro | Alerrandro |

O relatório registra concordância em **5/5** casos, zero empates e estabilidade em **8/8** variações. Carlos Vinícius permanece excluído em todos os cenários por suspensão registrada; não foi necessário reduzir suas notas esportivas.

## Interpretação

Em quatro cenários, Alerrandro é a única opção viável. No cenário com uma vaga extra de estrangeiro, Sanabria também é viável: Alerrandro recebe 7,90 e Sanabria 6,40. Pelas notas registradas, Alerrandro é pelo menos tão bom em todos os critérios ativos e melhor em três; portanto, esse caso não exige escolher entre vantagens conflitantes.

A estabilidade 8/8 foi calculada no cenário inicial, onde existe apenas um jogador viável. Assim, ela é esperada mesmo com outras combinações de pesos positivos; ainda não demonstra que os pesos sejam bons para uma disputa competitiva. A concordância 5/5 é descritiva desta rodada, com cenários relacionados. O arquivo registra declaração de avaliação prévia e responsáveis diferentes, mas não permite verificar a independência real da avaliação.

Há um ajuste de redação nas justificativas: “Alerrandro é a única opção viável” vale para quatro cenários; com uma vaga extra, ele é a opção de maior nota entre duas viáveis.

## Dados que precisam continuar explícitos

- As fontes de perfil identificam os jogadores, mas não comprovam, sozinhas, as notas atribuídas ou os custos hipotéticos. Convém registrar período de observação e evidências específicas para fundamentar as notas.
- O texto de Sanabria menciona pouca amostragem. É preciso separar desempenho observado de incerteza: poucos minutos não provam qualidade baixa.
- A justificativa de Braithwaite menciona salário alto. Neste estudo o salário mensal não está parametrizado: o desembolso de R$ 23 milhões corresponde apenas a taxa e despesas iniciais. A objeção salarial permanece um argumento humano, não um bloqueio calculado.
- A suspensão de Carlos é uma decisão conservadora documentada do estudo; o relatório não comprova uma transferência oficial.

## Próximo experimento

Preservar esta rodada como evidência do funcionamento dos filtros. Para testar uma escolha entre alternativas viáveis com vantagens conflitantes, iniciar uma rodada hipotética com orçamento de **R$ 160 milhões** e limite de **quatro estrangeiros**, mantendo as notas, os custos e a suspensão de Carlos. É um cenário de estresse, não uma recomendação de orçamento real para o Internacional. Registrar as novas escolhas antes de revelar o ranking. Não antecipamos aqui o vencedor desse experimento.

Uma conclusão defensável até aqui é: **a prova de conceito reproduz decisões de viabilidade e respeita as restrições registradas neste recorte; ainda falta evidência para avaliar a seleção entre candidatos competitivos.** Não é validação de preço, de desempenho futuro ou de generalização a outros elencos.

## Rastreabilidade

- Arquivo analisado: prova-de-conceito-recomendacao.json.
- Rodada: a24ec41d-e883-4638-a392-95d56a8a05ef.
- Instante registrado no arquivo: 2026-11-17T19:04:28.009Z.
- SHA-256 do arquivo original: 8b5bff9901257aedc26cb2f8d7524beec96176f8adc4dc8c018531b23e57a4dd.
- O arquivo original foi somente lido; nenhuma avaliação ou configuração do app foi alterada nesta análise.
