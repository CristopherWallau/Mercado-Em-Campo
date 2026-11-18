# Como defender o Mercado em Campo e sua evolução

Documento de trabalho de 18/11/2026. Escopo: Estudo piloto, método `recomendacao-esportiva-v5`. **Atualização:** a importação esportiva em lote já foi ligada ao piloto; veja [o fluxo implementado e suas limitações](IMPORTACAO-ESTATISTICAS.md).

## A afirmação central

> Desenvolvemos um sistema de apoio à decisão para montagem de elenco. Ele filtra candidatos pelas restrições do cenário e recomenda o melhor avaliado para a função, segundo critérios documentados pela equipe. Cada recomendação mostra seus motivos, custos considerados e limitações.

O mecanismo atual é determinístico: filtros de viabilidade e média ponderada de encaixe, avaliação esportiva e adequação ao projeto. Não há treinamento estatístico dos pesos, previsão validada de preço ou execução de um modelo CIES. O custo de contratação é uma entrada documentada do cenário, não uma estimativa automaticamente comprovada.

O resultado que já podemos defender é **coerência das regras com os dados e objetivos declarados**. A capacidade de prever desempenho futuro, fechar uma transferência ou recomendar em outros mercados ainda precisa de avaliação própria. Pesos coerentes para a equipe não equivalem a calibração estatística.

## O que já funciona e o que ainda depende da equipe

| Parte | Situação atual | Evolução para reduzir trabalho manual |
| --- | --- | --- |
| Filtros e cálculo | Aplicados automaticamente aos candidatos selecionados; custo é filtro e não dá bônus | Processar um catálogo maior com índices por ID e posição; medir desempenho antes de afirmar capacidade de carga |
| Entradas esportivas | Estatísticas por CSV/TSV, validação, taxas por 90 e evidências anexadas; as três notas e argumentos ainda são preparados pela equipe | Conectar uma fonte atualizável e oferecer notas de referência com regra por função e origem explícita |
| Contexto tático | Critérios e pesos definidos pela equipe para a vaga | Salvar perfis de função e de clube, reaproveitáveis para vários candidatos; revisão contextual continua necessária |
| Custos e disponibilidade | Hipóteses, fontes, datas e revisão humana; ausência de dado impede recomendação como viável | Atualizar fatos contratuais em lote, registrar faixas/condições publicadas e encaminhar exceções para revisão |
| Importação de arquivos | O piloto importa estatísticas para os IDs cadastrados e reaproveita uma base local entre grupos; outra área importa referências e custos | Ampliar o catálogo com identidade validada e conectar a coleta ao formato de entrada |
| Coleta automática | Há um conector separado para histórico de transferências, com validação e cache; não fornece os indicadores esportivos ou preços atuais desta PoC | Escolher fonte permitida com cobertura dos jogadores-alvo e conectar apenas os campos efetivamente oferecidos |
| Explicação e auditoria | Relatórios congelam entradas, pesos, versões, escolhas, filtros e resultados | Manter histórico de atualizações e destacar quais dados mudaram entre rodadas |

O piloto atual tem grupos fixos de cinco jogadores e catálogo controlado. A importação existente não cria automaticamente jogadores desconhecidos. Ainda não demonstramos operação com milhares de atletas, coleta esportiva contínua ou atualização sem intervenção do analista.

## A resposta sobre escalabilidade

> A regra de recomendação é reaplicável a novos candidatos, mas a ampliação depende de automatizar e padronizar as entradas. O piloto usa quinze jogadores para testar a decisão. A evolução prevista é uma base compartilhada, importação em lote e atualização das informações que mudaram; o analista passa a revisar contexto e exceções.

Há três problemas diferentes: quantidade de jogadores, frequência de atualização e qualidade/cobertura das fontes. Uma regra que calcula rapidamente não resolve sozinha a falta de dados. Ter uma planilha de dez mil linhas também não demonstra que os valores estejam atualizados ou que o piloto aceite todo esse catálogo.

O fluxo proposto é:

1. **Identificar:** um ID estável por jogador, com clube, posição, período, origem e data de consulta. Resolver homônimos antes de associar registros.
2. **Importar:** receber estatísticas, contratos e informações econômicas de arquivos ou fontes permitidas. Atualizar o mesmo registro, preservando origem e histórico.
3. **Preparar:** derivar taxas por 90 minutos quando houver minutos suficientes; diferenciar competição, temporada e função. Dado ausente continua ausente.
4. **Avaliar:** gerar referências esportivas por função a partir de critérios publicados e de um grupo de comparação adequado. Comparar apenas os cinco escolhidos e sempre reescalar suas notas pode tornar o resultado instável; a referência precisa ser definida e versionada.
5. **Contextualizar:** o analista registra o papel desejado, pesos, condições específicas e eventuais correções justificadas. O sistema distingue nota derivada de dados de nota editorial.
6. **Decidir e explicar:** aplicar os filtros do clube/cenário, ordenar os viáveis e registrar quais dados sustentam o resultado.

Esse fluxo é proposto; somente as partes descritas como atuais na tabela já estão implementadas. Integrações futuras dependem de cobertura, permissão de uso, limites e eventual custo da fonte escolhida.

## Como reduzir o preenchimento de notas

Separar **dados do jogador** de **preferências do cenário** evita repetir a pesquisa para cada comparação. As estatísticas de um jogador/período podem ser reaproveitadas em várias análises; o perfil de função e os pesos podem ser reaproveitados para vários candidatos. A avaliação contextual não precisa ser idêntica entre posições ou clubes.

A primeira automação já recebe CSV/TSV, sem depender de uma API. O arquivo identifica jogador, temporada, competição, minutos, métricas disponíveis, fonte e data. O importador valida unidades e completude, apresenta a prévia e atualiza os registros em lote. A coleta disponível continua parcial: o exemplo publicado cobre somente Arce. A conversão dos indicadores em notas ainda precisa de regra e validação.

As notas derivadas precisam de uma regra documentada por posição e uma referência de comparação. Por exemplo, criação e progressão podem informar a avaliação de um meia; duelos e cobertura podem informar a de um zagueiro. Não basta transformar o total de gols ou a média de um fornecedor em uma nota universal. Os indicadores citados são exemplos para investigar, não dados já coletados nem coeficientes validados.

Condição clínica, renovação, aceite do clube e preço negociado podem continuar exigindo revisão humana. Uma atualização contratual pode disparar um alerta; fim de contrato não autoriza preencher automaticamente taxa, luvas e comissões com zero. Notícias podem sinalizar uma pendência, mas sua ocorrência não determina sozinha uma mudança de nota ou de preço.

## Como mostrar o trabalho em uma demonstração

1. **Definir a decisão:** mostrar os três grupos e explicar titular, reserva e sucessão por aposentadoria.
2. **Abrir as entradas:** apresentar uma ficha com fonte, data, notas e custo hipotético. Explicar o que é fato publicado, julgamento da equipe e premissa do cenário.
3. **Demonstrar uma mudança coerente:** no caso Arce/Alerrandro, mostrar que orçamento maior sozinho não libera a vaga de estrangeiro. Com orçamento e vaga suficientes, o melhor avaliado passa a ser recomendado.
4. **Mostrar a falta de orçamento:** a alternativa interna passa a ser escolhida, como Bruno Henrique no meio e Maripán na zaga.
5. **Examinar uma divergência:** na rodada da zaga, João Marcelo recebeu notas iguais ou superiores às de Lyanco nos três critérios; abrir mais orçamento não deveria obrigar a escolher Lyanco. A divergência levou a equipe a discutir suas notas e a memória do custo informado.
6. **Abrir o relatório:** mostrar que o resultado pode ser reconstruído a partir das entradas e da versão do método. Apontar a análise de sensibilidade e os testes de lógica como verificações de comportamento.
7. **Demonstrar a entrada em lote:** abrir **Estatísticas em lote → Importar ou atualizar estatísticas**, carregar o exemplo parcial, conferir a prévia e mostrar as taxas por 90 nas evidências. Explicar que a coleta recorrente e a conversão em notas ainda são etapas futuras.

## Como interpretar os resultados já obtidos

| Evidência | O que sustenta | Limite da conclusão |
| --- | --- | --- |
| Meio: 6/6 escolhas coincidentes, método v5 | Concordância descritiva nesta rodada e nestes dados | Não é 100% de acerto em transferências ou em desempenho futuro |
| Zaga: 4/6 escolhas coincidentes, método v5 | Permite discutir dados, critérios e escolhas humanas | As divergências não precisam ser removidas para o trabalho ser útil |
| Ataque: revisão v4 → v5 | A equipe identificou que o bônus de economia contrariava o objetivo e reformulou a regra | A reanálise dos mesmos dados não é uma nova validação independente |
| Variações de pesos | Mostram se o topo muda nas variações testadas | Quando um candidato tem todas as notas iguais ou maiores, estabilidade é esperada; não comprova pesos calibrados |
| Testes de software | Verificam filtros, limites, empates, dados ausentes e regressões | Não comprovam que as notas editoriais descrevem corretamente a qualidade dos jogadores |

Não somar rodadas de versões distintas para produzir uma taxa geral de acerto. Não tratar cenários do mesmo grupo como amostras independentes. Revisões de nota justificadas por evidência podem ser feitas e versionadas; o relatório original continua sendo a rodada anterior.

A análise de sensibilidade tem apoio na [orientação do JRC sobre indicadores compostos](https://knowledge-for-policy.ec.europa.eu/composite-indicators/toolkit_en/navigation-page/10-step-guide_en/step-8-sensitivity-analysis_en). A referência fundamenta investigar como escolhas de dados, pesos e agregação afetam o resultado; não valida as notas ou os pesos específicos do nosso app.

## Próximos passos que podem ser medidos

1. **Concluir e congelar o ciclo atual:** guardar os relatórios e registrar as revisões propostas pela equipe. Manter a regra v5 fixa enquanto se avaliam novas entradas.
2. **Usar a importação esportiva já implementada:** reunir dados documentados para os quinze jogadores escolhidos, com IDs, período, minutos e origem. Medir cobertura dos campos e tempo de preparação antes/depois. Não prometer redução de tempo antes de medi-la.
3. **Documentar uma nota de referência por posição:** publicar os indicadores disponíveis, as transformações, os limites por amostra e os pontos de revisão humana. Distinguir nota derivada de avaliação editorial.
4. **Avaliar novos casos:** usar jogadores e escolhas ainda não vistos para essa versão, idealmente com outro avaliador. Registrar divergências antes de decidir por novas mudanças.
5. **Ampliar a operação:** conectar uma fonte estruturada, definir atualização e cache, ampliar o catálogo, indexar IDs/posições e medir processamento em lotes maiores. Uma carga sintética avalia desempenho do software; dados reais e avaliação separada são necessários para avaliar a recomendação.

Indicadores úteis para essa evolução: proporção de campos com origem/data válidas, dados ausentes, registros desatualizados, tempo humano por atualização, tempo de processamento por tamanho de lote e quantidade de exceções que exigem revisão. Concordância humana é uma medida adicional, sempre contextualizada pela amostra e pelo protocolo.

## Respostas curtas para a disciplina

**“Por que só quinze jogadores?”** — Porque a PoC testa a lógica e a explicação em três funções e condições contrastantes. O recorte ainda não demonstra generalização para todo o mercado.

**“Vocês vão preencher todos os jogadores manualmente?”** — O piloto já importa estatísticas estruturadas em lote, calcula derivados e reaproveita os dados entre grupos. A coleta e as notas ainda dependem da equipe. Os próximos passos são conectar uma fonte atualizável e documentar notas de referência por função; a equipe continua revisando contexto e exceções.

**“Isso é inteligência artificial?”** — O mecanismo apresentado é um sistema baseado em regras e pontuação multicritério. Seu valor está no apoio à decisão e na explicação das escolhas; não depende de alegar um modelo treinado.

**“O sistema descobre o preço real?”** — A versão atual usa condições publicadas ou hipóteses explícitas de custo para testar viabilidade. Estimar valor e negociar preço são problemas distintos, ainda sem validação preditiva nesta PoC.

**“Qual é a contribuição do projeto?”** — Transformar avaliações e restrições dispersas em uma comparação reproduzível, contextual e explicável, mostrando quando contratar, usar o banco ou manter uma alternativa viável.
