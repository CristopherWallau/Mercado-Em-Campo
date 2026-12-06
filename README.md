# Mercado em Campo

App web responsivo de análise de elenco, recomendações de substituição e avaliações próprias. A versão 0.2 implementa os fluxos do [Figma](https://www.figma.com/design/ap9HrNpW4XeXNTPdUwNoVW/Sem-t%C3%ADtulo?node-id=0-1) e dos esboços: entrada, cadastro com time do coração, escalação, formações, reservas, notícias e configurações.

> **Chegou agora no projeto?** Comece pelo [Guia do Mercado em Campo](docs/guia/README.md): o que o app faz, mapa do código, de onde vêm os dados, como a nota MC e os valores são calculados (incluindo a regressão hedônica), banco de dados e avaliação de IHC.
>
> **Site para testar:** https://cristopherwallau.github.io/Mercado-Em-Campo/

**A base contém 88 jogadores reais de Internacional, Grêmio, Palmeiras e Flamengo, consultados em 15/11/2026. Notas iniciais, atributos financeiros e orçamento são hipóteses de simulação.** O app não trata esses números como cotações, preços de venda ou orçamento real dos clubes.

## Versão para o usuário

O usuário não avalia jogadores: ele escolhe um titular, abre **Trocar jogador** e vê o pódio ordenado pela **nota de recomendação MC**, definida pela equipe em `src/mc-scores.ts`. Para Alerrandro, Thiago Maia e Mercado, o pódio compara só os cinco nomes que analisamos (Mikael é recomendado no ataque, Maripán na zaga, e Eric Ramires no meio, porque o contrato de Thiago Maia vai só até dezembro de 2026). O menu tem Escalação, Mercado, Notícias e Configurações; Estudo piloto, Preços MC e Avaliações saíram da navegação, e o código continua no projeto. É preciso entrar com uma conta; o modo convidado foi removido.

## Rodar localmente

Requisitos: Node.js 24 e npm. O servidor usa o SQLite nativo do Node.

```bash
npm ci
npm run dev
```

Abra http://127.0.0.1:5173. O comando inicia a interface Vite e a API local na porta 5174. Não é necessário configurar serviços externos ou credenciais.

Para acessar no celular conectado à mesma rede:

```bash
npm run dev -- --host 0.0.0.0
```

Abra `http://IP-DO-COMPUTADOR:5173` no celular. A conta fica no servidor do computador.

O banco das contas é criado em `.data/mercado.sqlite`. Essa pasta não vai para o Git. Faça cópia da pasta para preservar contas ao mover o projeto.

## Fluxos implementados

- Cadastro por e-mail e senha, nome, telefone opcional e time do coração (Inter, Grêmio, Palmeiras ou Flamengo).
- Login, lembrança de sessão, saída, edição de perfil e troca de senha. Senhas são derivadas com scrypt e salt; a sessão usa cookie HttpOnly e SameSite, com token aleatório armazenado como hash no banco.
- Interface clara e minimalista, com navegação lateral branca e verde como destaque. Campo vetorial proporcional e painel de profundidade do elenco, reservas e destaques. Fotos oficiais disponíveis nos perfis; quando ausentes, aparecem as iniciais.
- Ao tocar no atleta, abre primeiro o perfil. **Trocar jogador**, no fim do perfil, abre a página de substituição. Confirmar a troca retorna imediatamente ao campo atualizado.
- **Voltar para a escalação** e a navegação **Escalação** sempre abrem o campo, inclusive quando a página já estava na área de escalação.
- Formações 4–3–3, 4–5–1, 4–2–3–1 e 4–4–2, com posições calculadas para cada desenho.
- Preservação dos titulares compatíveis ao mudar a formação. As posições restantes usam o banco; se não houver alternativa viável, a vaga permanece aberta.
- Remanejamento entre posições compatíveis, envio ao banco, limpeza e preenchimento do time.
- Reservas com custo zero e contratação simulada de jogadores de fora do elenco. Um atleta substituído permanece no elenco, disponível no banco.
- Pódio que considera posição, saldo, titulares já escalados e limite de estrangeiros após a substituição.
- Mercado com cards ou tabela, busca sem acento, filtros combináveis de posição, clube, país da base, idade e custo máximo; favoritos, viabilidade e ordenação por nota, idade, custo ou valor atribuído. Paginação de 12 atletas.
- Comparação de até três jogadores entre diferentes buscas, com nota, idade, posição, custo, valor próprio e restrições no mesmo cenário. No celular, a tabela desliza horizontalmente.
- **Preços MC**: pesquisa da última janela concluída cadastrada, 30 registros com fontes, condições da negociação, motivos de exclusão e exportação da base/análise. Piloto com os oito centroavantes do catálogo principal.
- **Estudo piloto**: de cinco a dez candidatos por vaga do 4–3–3, com rascunhos separados e quatro prospectos de clubes da Série B com fichas de pesquisa e fontes.
- Caderno de avaliações com nota, valor próprio, responsável, argumento, data e fonte opcional.
- O valor da equipe para atletas reais começa vazio, sem preencher automaticamente um preço fictício. A pesquisa pode abrir a avaliação já com a fonte da negociação.
- Oito notícias oficiais dos quatro clubes com data, filtros, leitura de contexto, favoritos locais e ligação direta para avaliar um jogador usando a notícia como fonte.
- Configurações com perfil, time do coração, temas claro/escuro, filtro inicial das notícias, senha, privacidade, ajuda e exportação.
- Salvamento do cenário na conta local. Exportação e importação JSON com validação e confirmação.

O time do coração personaliza o feed. O **elenco em análise** pode ser alterado independentemente, com confirmação antes de iniciar outro time. As avaliações e favoritos são mantidos ao trocar o clube analisado; a escalação, o saldo e o histórico de trocas são reiniciados.

## Regras de recomendação

O **Estudo piloto** agora oferece três grupos fixos de cinco jogadores escolhidos pela equipe: ataque de Alerrandro, reserva de Thiago Maia e sucessão de Mercado. O orçamento inicial permanece em R$15 milhões; os casos de mais orçamento permitem testar os nomes mais caros sem declará-los viáveis no cenário inicial. O botão **Preencher com análise de exemplo** carrega uma análise verossímil, com fontes, e o cartão **Resultado** mostra a troca recomendada (Mikael por Alerrandro, Eric Ramires como reserva de Thiago Maia, Maripán por Mercado). Veja [os grupos, fontes e premissas](docs/GRUPOS-INTER.md). Os rascunhos anteriores por posição continuam acessíveis.

| Conceito                             | Comportamento                                                                                                                         |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Nota inicial                         | Hipótese editorial de demonstração, sem estatística de desempenho real.                                                               |
| Nota com avaliação                   | Nos reais, nota manual da equipe. A combinação 55% demo + 45% equipe fica somente no cenário fictício. |
| Ordem                                | Viáveis primeiro; nos reais, análises contextuais completas antes das pendentes, depois nota decrescente. No empate, preferência ao titular e menor custo. |
| Nosso valor                          | Opinião registrada; altera o valor atribuído ao time, sem mudar o custo de contratação.                                               |
| Custo de contratação                 | Hipótese didática independente. É descontada do saldo ao confirmar.                                                                   |
| Titular ou reserva do próprio elenco | Custo zero. Uma troca interna não reduz o orçamento.                                                                                  |
| Jogador substituído                  | Vai para o banco. Não existe receita automática de venda.                                                                             |
| Posições                             | Mesma posição, com intercâmbio entre meias e volantes nos espaços centrais. A compatibilidade é uma regra tática do protótipo.        |
| Estrangeiros                         | Limite configurável para os 11 escalados, com país de referência Brasil. Considera a saída do titular antes da entrada do substituto. |
| Manter o titular                     | Recomendado quando nenhuma alternativa viável tem nota superior.                                                                      |

As posições específicas (LD, LE, VOL etc.) organizam a simulação; os clubes podem usar categorias mais amplas. No Inter, Palmeiras e Flamengo, o país foi inferido do local de nascimento publicado no perfil. Isso pode divergir da nacionalidade esportiva (por exemplo, Andreas Pereira e Jorginho). Dupla nacionalidade e elegibilidade de competição não foram verificadas. O Grêmio informa a nacionalidade nos seus perfis. O limite não representa um regulamento oficial. Quando a fonte não confirma o país, o atleta pode ser analisado e avaliado, mas sua contratação fica bloqueada na simulação.

## Fontes e imagens

- [Elenco oficial do Internacional](https://www.internacional.com.br/equipes/masculino).
- [Elenco oficial do Grêmio](https://gremio.net/futebol/).
- [Elenco oficial do Palmeiras](https://www.palmeiras.com.br/elenco/).
- [Elenco oficial do Flamengo](https://www.flamengo.com.br/futebol/elenco).
- Cada registro em `src/content/official-players.json` inclui seu perfil oficial e a data de consulta. Idades correspondem à data dessa base.
- Cada notícia em `src/content/news.json` tem fonte, data original, resumo próprio e jogador associado. Matérias antigas são apresentadas com suas datas, sem indicação falsa de atualidade.
- Fotografias: divulgação dos clubes. Elementos de interface de referência: arquivo Figma fornecido pela equipe. As imagens são locais; não há URLs temporárias do Figma na execução.

Os scripts abaixo atualizam manualmente os recortes; não há sincronização periódica ou scraping em segundo plano:

```bash
node scripts/import-official.mjs
node scripts/expand-official.mjs
node scripts/import-news.mjs
npm run data:research
npm run data:check
```

Antes de atualizar a base, confira a data de consulta e as posições usadas nos scripts. Esses importadores dependem do HTML das fontes e podem precisar de ajustes quando os sites mudarem. Na apresentação, a versão salva funciona sem depender da disponibilidade dos sites, exceto ao abrir uma matéria original.

## Pesquisa de preços por janela

O recorte inicial é a **segunda janela brasileira da Série A de 2026**, encerrada em 11/09. O [calendário da CBF](https://www.cbf.com.br/a-cbf/drt/janela-de-transferencia) informa início nacional em 09/07; a abertura internacional foi em 20/07. A interface identifica as datas e consulta as janelas cadastradas no horário de Brasília. Uma janela em andamento nunca é tratada como concluída.

`scripts/research-seed.mjs` contém a curadoria, regenerada em `src/content/transfer-research.json` com `npm run data:research`. `npm run data:check` valida a estrutura e confere que o snapshot corresponde à curadoria. Não há coleta automática. Para avançar de janela, cadastre datas verificadas, mantenha os registros anteriores com seus IDs e acrescente fontes e negociações do novo recorte. Se uma janela nova estiver vazia, o motor não usa a anterior silenciosamente. Há aviso quando a data de análise ultrapassa o calendário cadastrado.

**Situação desta primeira coleta:** 28 registros associados ao recorte e dois casos anteriores mantidos para auditoria. Inclui negócios incompletos, um negócio desfeito e outras posições. **Não são 30 comparáveis válidos. Nenhum centroavante atende ainda a todos os critérios; a base publicada não gera uma faixa monetária.** Isso é exibido como “Ainda sem estimativa”, sem usar custos fictícios como substitutos.

O método `comparaveis-ca-v1` só calcula mínimo, mediana e máximo quando há pelo menos três compras independentes de centroavantes, com destino à Série A, diferença de idade de até quatro anos, 100% dos direitos adquiridos, taxa fixa isolada e equivalente em reais documentado na fonte. Não usa notas de demonstração, orçamento, percentuais de direitos extrapolados, salários ou rumores. Não divulgado permanece `null`; taxa zero é registrada separadamente. Bônus e totais contábeis não entram na parcela fixa.

Os números pesquisados são identificados como noticiados ou provenientes de documento oficial; conferir uma fonte não confirma todos os campos da transação. Fontes sem data de publicação não sustentam o cálculo na análise por data. O próprio jogador não é comparável de si mesmo. Contrato restante e desempenho pré-transferência ainda precisam ser pesquisados: não há coeficientes inventados para esses dados ausentes. A faixa, quando houver amostra suficiente, será uma referência exploratória, não um intervalo de confiança ou um modelo validado de previsão. Os custos simulados do campo continuam separados.

Exemplo de conciliação: a [apresentação de Freitas no ge](https://ge.globo.com/futebol/times/flamengo/noticia/2026/09/04/freitas-celebra-chegada-ao-flamengo-e-promete-intensidade-nao-tem-uma-bola-perdida.ghtml) apresenta versões divergentes de valores; o [relatório oficial do Flamengo, nota 7](https://storage.googleapis.com/crf-strapi-media-prd/Relatorio_de_Transparencia_e_Demonstracoes_Financeiras_3_Tri_2026_d4fa815359/Relatorio_de_Transparencia_e_Demonstracoes_Financeiras_3_Tri_2026_d4fa815359.pdf#page=42) soma outras despesas à contratação. O app preserva ambas as fontes e exclui esse negócio do cálculo. Também mantém o empréstimo de Gabriel Pereira fora da amostra e não converte o valor não divulgado de Sanabria em zero.

## Roteiro de apresentação

1. Crie uma conta escolhendo um dos quatro clubes, ou entre na sua conta. O seletor permite mudar o elenco depois.
2. Mostre o campo e altere a formação. Selecione um atleta para abrir seu perfil; use **Trocar jogador** para ver o pódio. Confirme uma substituição para retornar ao campo atualizado.
3. No Inter, selecione Alerrandro. Com limite de três estrangeiros, Sanabria aparece bloqueado; com quatro, ele se torna uma alternativa do próprio banco, sem custo.
4. Confirme uma troca interna e mostre o antigo titular no banco. Envie um atleta ao banco e preencha a vaga novamente.
5. Abra Notícias, escolha uma matéria e use a ação de avaliação para preencher a fonte. Registre uma nota, um valor e uma justificativa.
6. Abra Configurações, altere o time do coração e observe a personalização do feed. Troque o tema se desejar.
7. Exporte o cenário e mostre a recuperação das alterações após recarregar ou entrar novamente na conta.
8. Abra o mercado, combine filtros e selecione dois ou três jogadores para comparar. Notas da equipe e custos planejados ou simulados permanecem identificados.

## Prova de conceito de recomendação

A entrada **Estudo piloto** concentra a apresentação em **cinco a dez candidatos para uma vaga do Internacional**, no 4–3–3, ou nos três grupos fixos de cinco definidos pela equipe. Cada vaga tem seu próprio rascunho, orçamento e notas. Novas rodadas usam `recomendacao-esportiva-v5`, em `src/poc.ts`: orçamento e disponibilidade são filtros; entre os viáveis, vence a maior média ponderada de encaixe, avaliação esportiva e projeto. Economia não gera pontos e custo zero não dá bônus. Os rascunhos mantêm suas notas, custos e proporções dos pesos esportivos; o antigo peso de custo é removido. Relatórios de métodos anteriores conservam as notas e resultados originais e têm download separado ao mudar de versão. Veja [a revisão com o caso Arce/Alerrandro](docs/REVISAO-METODO-V5.md). A configuração começa sem notas ou custos externos inventados.

O fluxo registra escolhas e justificativas de outro integrante para cinco cenários por posição ou seis nos três grupos da equipe, antes de revelar os rankings. Mostra concordância descritiva, empates, motivos de bloqueio, componentes de nota, verificações de lógica e sensibilidade aos três pesos esportivos. O relatório JSON congela os dados e os resultados originais. O rascunho e a última rodada são salvos localmente por conta; exporte relatórios para guardar mais de uma rodada. O estudo não modifica o cenário principal. **A validação com especialistas ainda depende de uma rodada real da equipe; fixtures e testes automatizados verificam o software.**

A versão 2 acrescenta disponibilidade para negociação: revisão com fonte, data e motivo; pendência, suspensão e indisponibilidade impedem a candidatura. Uma hipótese de negociabilidade precisa ser explícita e não confirma disponibilidade real. Carlos Vinícius começa suspenso por negociação noticiada, sem presumir transferência oficial. Notas e custos antigos são preservados; a última rodada pode ser baixada após editar ou recarregar.

A seção de Série B permite comparar um grupo de cinco com Mikael e Perotti no ataque, Crystopher no meio ou João Basso na zaga, com orçamento inicial de R$15 milhões. As fichas têm dados publicados, fontes e datas; não geram notas, custos desconhecidos ou disponibilidade confirmada. As demais posições usam o catálogo enquanto não há fichas específicas de prospecção. As orientações por função indicam o que investigar, sem alegar coleta automática dessas estatísticas. Rascunhos antigos recebem campos vazios dos novos candidatos, preservando suas avaliações e o recorte de centroavantes. Consulte [a pesquisa de prospecção](docs/PROSPECCAO-SERIE-B.md).

O protocolo, as fórmulas, as limitações e o roteiro da apresentação estão em [docs/PROVA-DE-CONCEITO.md](docs/PROVA-DE-CONCEITO.md).

**Estatísticas em lote:** dentro do Estudo piloto, abra **Importar ou atualizar estatísticas** para receber CSV/TSV ou células de planilha, com os IDs dos quinze jogadores dos três grupos. A prévia valida números, datas, fontes e identidade; os totais geram taxas por 90 e percentuais de duelos, sem transformar campo vazio em zero. A base local por conta pode ser reaproveitada entre grupos e os relatórios congelam as evidências. Notas, custos e disponibilidade permanecem sob avaliação da equipe; não há coleta recorrente ou conversão automática em notas. Há um exemplo real parcial de Arce com fonte e um modelo vazio dos quinze. Consulte [o formato, a demonstração e os limites](docs/IMPORTACAO-ESTATISTICAS.md).

## Referência externa e recomendação contextual

**Preços MC → Valores externos** é a entrada principal para referências publicadas às quais a equipe tenha acesso. CIES, TransferRoom e Outro são identificadores de fonte; **não há API conectada, execução do modelo CIES, verificação com o fornecedor ou importação automática de cotações**. Nenhum valor externo foi inventado ou incluído como exemplo na base publicada. O cadastro exige faixa ou valor pontual, moeda, data, URL original, participação dos direitos e condições consideradas. Em moeda estrangeira, o critério financeiro exige câmbio, data e fonte da conversão. O uso dos dados depende das condições do fornecedor; a referência manual continua assim identificada.

O perfil de cada jogador real oferece **Analisar para esta vaga**, **Ajustar pesos e objetivo**, **Cadastrar referência externa** e **Planejar custo e salário**. As referências ficam por jogador; planos são específicos de clube e jogador; avaliações contextuais ficam por clube, formação, objetivo, vaga e jogador. Mudar o objetivo ou a formação não aplica silenciosamente a avaliação de outra função. É preciso revisar manualmente as análises quando o elenco ou as evidências mudarem. Ao trocar de clube, os registros são preservados e os critérios ativos voltam ao padrão para o novo cenário.

Os padrões iniciais são escolhas transparentes da aplicação, não coeficientes científicos:

| Critério | Peso inicial | Origem |
| --- | --- | --- |
| Encaixe tático | 30 | Nota manual para a vaga |
| Necessidade do elenco | 20 | Nota manual para o elenco atual |
| Avaliação da equipe | 25 | Nota contextual; usa a nota do caderno quando não há nota contextual |
| Relação valor/custo | 15 | Referência externa e desembolso inicial planejado |
| Adequação ao projeto | 10 | Nota manual para resultado imediato, desenvolvimento/revenda ou profundidade |

`contextualRecommendation()` em `src/recommendation.ts` normaliza os pesos ativos e calcula `Σ(nota × peso) / Σ(pesos)`, em escala 0–10. **Todos os critérios ativos precisam de dados para gerar a nota final.** Zero é uma nota válida; vazio fica pendente. O preset **Análise sem preço externo** desativa o critério financeiro explicitamente, permitindo avaliar os demais sem inventar uma referência. Uma nota completa pode continuar bloqueada por orçamento, posição, país, limite de estrangeiros ou teto salarial.

Para contratação externa, o critério financeiro é `min(10, 5 × referência central em BRL / (taxa + despesas iniciais))`. Custo igual à referência central, sem extras, recebe 5; metade recebe 10. Com custo zero e referência positiva recebe 10. Taxa, despesas e participação precisam estar documentadas no plano, e a referência precisa representar 100% dos direitos, na mesma participação do plano. Essa razão não é uma previsão de preço nem um retorno financeiro validado. Jogadores já no elenco recebem 10 nesse critério por não exigirem desembolso inicial adicional; sua adequação esportiva é julgada nos demais critérios.

Referência com data futura, vencida pela validade definida pela equipe (padrão 180 dias), sem conversão completa ou com participação incompatível não gera nota financeira. O plano usa reais e soma taxa e despesas conhecidas para a simulação. Sem taxa informada, permanece o custo fictício identificado; despesas desconhecidas não entram no saldo, mas impedem a nota financeira. O salário mensal é registrado em **R$ mil**, comparado com um teto opcional **por jogador**, e não representa a folha completa nem é abatido do orçamento de transferências. Com teto definido, um candidato de fora do elenco sem salário informado fica bloqueado.

Referências, planos, critérios e avaliações são salvos no cenário da conta local ou no navegador do convidado e entram na exportação/importação JSON. Cenários antigos sem `recommendation` são migrados com os novos registros vazios; os dados anteriores são preservados. O cenário fictício mantém seu comportamento didático anterior. A pesquisa `comparaveis-ca-v1`, os negócios e suas fontes continuam disponíveis nas outras abas de Preços MC como pesquisa separada.

## Piloto automático gratuito

**Preços MC → Automático grátis** consulta uma base pública sem chave de API nem assinatura. `scripts/free-source.mjs` baixa os arquivos compactados de jogadores e operações do [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets), publicado sob CC0. Usa somente montantes noticiados das operações (`transfer_fee`), nascimento, posição e datas; descarta as colunas de cotação de mercado. A atribuição à base original continua visível. O snapshot incluído contém **384 operações de clubes brasileiros selecionados, até 06/07/2026**. O fornecedor [pausou as atualizações](https://github.com/dcaribou/transfermarkt-datasets/discussions/383); consultar hoje não significa obter dados atuais. Este piloto histórico fica separado do recorte estrito da última janela.

`freeEstimate()` em `src/free-estimate.ts` seleciona operações da mesma posição, diferença de idade de até quatro anos e histórico de quatro anos até a data coberta. Exclui datas futuras, valores desconhecidos ou zero e operações do próprio jogador pela data de nascimento. Exige nascimento ou identidade externa para evitar auto comparação; nomes não são associados por aproximação. Seleciona até 15 jogadores distintos, ordenando por proximidade de idade e depois data, e exige pelo menos cinco para calcular mediana e percentis 25 e 75. O filtro de clubes usa nomes exatos, para não incluir Santos Laguna ou Atlético Madrid por engano. Na data de consulta, 51 dos 88 atletas têm identificação e amostra mínimas; os demais ficam sem faixa. Não há cotação ou nota inventada para preencher lacunas.

**É uma referência exploratória de operações, não uma previsão validada de valor individual.** A base não distingue consistentemente empréstimo de compra, participação adquirida ou bônus. Posições são as cadastradas no snapshot, não necessariamente as da data da operação. Não usa contrato, desempenho, salários ou inflação e não converte os montantes para reais. Por isso o piloto **não alimenta automaticamente as referências externas, a nota financeira, custos ou orçamento**. O teste temporal deixa as operações de 2026 fora do histórico de treino e exclui o próprio jogador; 59 de 60 casos têm amostra. O erro percentual absoluto mediano observado é **53,5%**, contra **60,0%** de uma mediana geral simples; erro absoluto mediano de €1,45 milhão. Esses resultados limitados aparecem na interface e ainda não sustentam alegações de precisão.

O servidor oferece `GET /api/free-data` para a base e o estado da consulta, e `POST /api/free-data/refresh` para atualização solicitada na interface. Ao abrir o piloto, consulta a fonte em segundo plano se a última tentativa tem mais de 24 horas. A interface acompanha o progresso; solicitações simultâneas compartilham o mesmo trabalho e há intervalo mínimo de 30 segundos para nova tentativa manual. **A atualização automática depende do servidor rodando e do acesso ao piloto; não é uma tarefa agendada com o aplicativo fechado.** Downloads usam URLs fixas, limites de tamanho e tempo, validação de colunas e datas. Falha ou cobertura regressiva preserva a base anterior. A gravação do snapshot é atômica em `.data/free-transfers.json`; sem API disponível, a interface usa a cópia incluída no build para a apresentação.

Para regenerar o snapshot publicado:

```bash
npm run data:free
```

O comando consulta a fonte e salva `src/content/free-transfers.json`. `npm run data:free -- --offline` reconstrói a partir dos CSV e README em `.data/free-source/`, sem rede. Apenas dados de teste sintéticos ficam nas fixtures; o snapshot publicado vem do download real. Antes de usar como estimador de contratação, precisamos enriquecer os dados com modalidade, direitos, contrato e desempenho, e avaliar o método em uma amostra independente mais ampla.

## Importação e avaliação em lote

Em **Preços MC → Em lote**, importe um CSV/TSV ou cole células copiadas do Excel/Google Sheets. O botão **Baixar modelo vazio** exporta IDs, nomes e clubes do elenco ou dos 88 jogadores reais, com a coluna `valor` vazia. Não é preciso abrir cada perfil. A importação usa somente dados fornecidos pela equipe; ainda não há coleta automática de CIES ou TransferRoom.

Para importar referências, inclua `id` ou `jogador` e `valor`, ou uma faixa em `valor_min` e `valor_max`. Data, fonte, fornecedor, moeda, direitos e condições podem ser informados uma vez na tela. Informações presentes na linha prevalecem sobre esses dados comuns. O reconhecimento usa ID ou nome exato, desconsiderando acentos; `clube` resolve homônimos. Nomes diferentes podem ser associados ao catálogo na prévia, e o nome externo fica salvo para reconhecer importações seguintes. Jogadores fora do catálogo não são criados automaticamente.

Selecione explicitamente a unidade (milhões ou unidades) e o formato numérico (brasileiro ou inglês), e confira os valores na prévia paginada. Números com sufixos como `20M` precisam ser normalizados na planilha. CSV com vírgula ou ponto e vírgula, TSV, aspas e células multilinha são aceitos; o limite é 2 MB e 10 mil linhas por arquivo. O app marca linhas sem associação ou com dados inválidos. Aplique somente as linhas selecionadas. Atualizar registros existentes exige marcar a opção correspondente; linhas duplicadas do mesmo jogador não podem ser aplicadas juntas. A validação ocorre antes de salvar o lote inteiro, evitando alterações parciais.

Custos podem vir em `taxa` e `despesas` (na unidade monetária escolhida, sempre em reais para o plano), e `salario_mil` (**R$ mil por mês**, independentemente da unidade das outras colunas). `fonte_custo` e `nota_custo` registram a origem do plano. Campos de custo vazios preservam valores anteriores ou ficam desconhecidos; não viram zero. Importar uma referência externa não modifica o custo de contratação por padrão. A opção **Criar hipótese de custo pela referência central** permite simular taxa igual ao valor central convertido, mediante despesas iniciais explicitamente definidas pela equipe e referência válida para 100% dos direitos. O plano é rotulado como hipótese, sem alegar preço pedido ou custo confirmado; salário não é inventado.

Em **Avaliar em tabela**, escolha uma vaga e preencha as notas dos candidatos na mesma tela, com justificativa e fonte comuns às linhas selecionadas. Editar uma nota seleciona a linha. É possível aplicar uma nota comum explicitamente definida pela equipe às linhas selecionadas. Há três modos: critérios atuais, nota da equipe + valor/custo (70/30), ou somente nota da equipe (100%). Os dois modos simplificados **alteram os pesos ativos do cenário inteiro ao salvar**; as notas dos outros critérios ficam guardadas. Dados ausentes permanecem pendentes e as restrições de contratação continuam independentes da nota.

As referências importadas ficam identificadas como **Importado em lote**, persistem no cenário da conta ou do convidado e entram na exportação JSON. Uma alteração posterior pelo formulário individual passa a ser identificada como registro manual, preservando a associação do nome externo. O próximo passo para atualização sem arquivos é conectar um fornecedor com acesso disponível; o importador não elimina essa dependência de dados.

## Verificação

```bash
npm test
npm run test:e2e
npm run build
```

Os testes de domínio e servidor verificam orçamento, países, titulares e reservas, formações, vagas abertas, remanejamento, migração de cenário, importação e autenticação. Os testes do Playwright usam Google Chrome instalado e cobrem desktop e celular, inclusive largura de 320 px.

Os testes de servidor usam bancos temporários em `.tmp/`. Os testes de navegador criam contas de teste com endereço `@example.com` no servidor local ativo.

Para servir o build localmente:

```bash
npm run build
npm start
```

Abra http://127.0.0.1:5174. `npm run preview` serve apenas a interface; use `npm start` para testar também as contas no build. Em uma futura publicação HTTPS, configure `NODE_ENV=production`, `APP_ORIGIN` com a origem pública e o ambiente de hospedagem apropriado.

## Organização

```text
src/App.tsx           # Workspace, escalação, mercado e avaliações
src/auth.tsx          # Entrada, cadastro e cliente da API
src/News.tsx          # Feed, filtros, favoritos e contexto
src/Settings.tsx      # Conta, preferências, senha e privacidade
src/ui.tsx            # Elementos compartilhados e formulário de avaliação
src/PlayerProfile.tsx # Perfil do atleta e ações de troca, avaliação e banco
src/Market.tsx        # Busca, filtros, cards/tabela, paginação e comparação
src/SquadInsights.tsx # Profundidade do elenco e destaques
src/modern.css        # Interface clara e componentes do mercado
src/Pricing.tsx       # Pesquisa de preços, fontes, auditoria e exportação
src/valuation.ts      # Seleção da janela, critérios, faixas e validação da base
src/valuation.css     # Interface da pesquisa de preços
src/recommendation.ts # Referência externa, plano, nota contextual e validação
src/Scouting.tsx      # Formulários, critérios e explicação da recomendação
src/scouting.css      # Interface da análise contextual
src/BulkScouting.tsx  # Importação com prévia e avaliações em tabela
src/bulk-import.ts    # CSV/TSV, associação, validação e aplicação atômica em lote
src/bulk.css          # Interface das tabelas e importação em lote
src/free-estimate.ts  # Faixa histórica por idade/posição e teste temporal
src/FreePrices.tsx    # Consulta automática gratuita e comparáveis
src/free-prices.css   # Interface do piloto histórico gratuito
src/poc.ts            # Método do estudo, cenários, sensibilidade e relatório
src/PocWorkspace.tsx  # Avaliação prévia da equipe e comparação de recomendações
src/poc.css           # Interface do estudo com cinco a dez candidatos por vaga
src/poc-roles.ts      # Vagas e orientações de avaliação por função
server/free-feed.mjs  # Cache e sincronização automática ao consultar o piloto
scripts/free-source.mjs # Download, seleção e validação do histórico gratuito
src/data.ts           # Catálogo, base fictícia preservada e clubes
src/formations.ts     # Coordenadas e compatibilidade de posições
src/domain.ts         # Regras, simulação e validação/migração JSON
src/content/          # Recortes verificados de atletas e notícias
server/app.mjs        # API, autenticação, SQLite e servidor do build
scripts/              # Inicialização e importação manual das fontes
public/               # Fotos, imagens de notícias e assets locais do Figma
tests/                # Domínio, servidor e testes no Chrome
```

## Limites desta etapa

As contas são locais, sem OAuth ou recuperação por e-mail. A verificação do e-mail, colaboração simultânea de equipes, revisão histórica das avaliações, coleta automática de notícias, dados reais de desempenho e estimativa confiável de custos são etapas futuras. O sistema não realiza negociações nem utiliza valores do Transfermarkt.

As simulações da primeira versão continuam no armazenamento original do navegador. Quando encontradas, o menu oferece **Recuperar versão anterior**, com confirmação antes de substituir o cenário atual. Arquivos JSON da versão 1 também são migrados na importação.
