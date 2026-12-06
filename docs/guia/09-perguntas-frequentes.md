# 9. Perguntas frequentes e glossário

## Perguntas que a banca pode fazer

**Os valores são reais?**
Os atletas, as transferências usadas como comparáveis e as notícias são reais. Os custos de contratação, o orçamento e a maioria das notas são simbólicos, porque avaliar centenas de jogadores à mão é inviável num MVP. O app avisa isso na tela. Veja a [seção 4](04-de-onde-vem-os-dados.md).

**De onde vem a nota MC?**
É a média ponderada de três critérios: encaixe na função (50%), nível esportivo (37,5%) e adequação ao projeto (12,5%). Os 15 jogadores dos três grupos do Inter foram avaliados pela equipe, com justificativa. Veja a [seção 5](05-nota-mc-e-recomendacao.md).

**Por que um jogador com nota maior não é o recomendado?**
Porque não cabe no orçamento ou estoura o limite de estrangeiros. A nota diz quem é melhor; as restrições dizem quem pode entrar. Exemplo: Alex Arce tem nota 8,1, mas custa R$ 37,7 mi.

**Como dá para automatizar isso?**
Valor por comparáveis (já existe no código e tem backtest), regressão hedônica para ajustar por desempenho e contrato, e nota MC por percentis dentro da posição. O analista revisa as exceções. Veja a [seção 6](06-valor-de-mercado-e-regressao.md).

**O que é a regressão hedônica, em uma frase?**
Um modelo que aprende, a partir de vendas reais, quanto cada característica (idade, posição, minutos, contrato, liga) acrescenta ou tira do preço de um jogador, como se faz com imóveis.

**O método de valor funciona?**
No backtest com as vendas de 2026, os comparáveis erram 53% (erro mediano), contra 60% de um chute ingênuo. Funciona melhor que chutar, mas ainda erra muito; por isso propomos a regressão com dados de desempenho e contrato.

**Os dados dos usuários estão seguros?**
No site publicado, a conta fica só no navegador da pessoa, e a senha é guardada como hash (PBKDF2), nunca em texto. Na versão local, o hash é feito com scrypt, e a sessão usa cookie HttpOnly. O teste com usuários não coleta dados pessoais sensíveis.

**Por que um app de verdade e não só o Figma?**
Para testar com dados e regras reais: o orçamento muda, o limite de estrangeiros bloqueia, o desfazer funciona. Isso deixa o teste com usuários mais próximo do uso real.

**As notícias são copiadas do ge?**
Não. Guardamos só título, resumo curto, foto e link, que é o que o próprio RSS do ge oferece. A matéria continua no site deles.

**O que vocês fariam diferente?**
Começar o teste com usuários mais cedo, ter uma fonte de estatísticas com licença clara desde o início e pensar acessibilidade desde o primeiro protótipo.

## Glossário

| Termo | Significado |
|---|---|
| **Nota MC** | Nota de recomendação do Mercado em Campo, de 0 a 10 |
| **Pódio** | Lista de substitutos de um titular, ordenada pela nota MC |
| **Recomendado** | Maior nota MC entre os que cabem no orçamento e no limite de estrangeiros |
| **Elegibilidade** | Regras que dizem se um jogador pode entrar numa vaga |
| **Comparáveis** | Transferências reais de jogadores parecidos, usadas para estimar valor |
| **Mediana** | Valor do meio de uma lista ordenada; não é distorcida por casos extremos |
| **Percentil 25 / 75** | Valores abaixo dos quais estão 25% / 75% dos casos; formam a faixa de valor |
| **Backtest** | Testar um método no passado, escondendo os resultados que ele tenta prever |
| **Linha de base** | Método ingênuo usado como comparação ("se nem isso o método supera, não serve") |
| **Regressão hedônica** | Modelo que explica o preço pela soma do valor de cada característica |
| **Percentil na posição** | "Melhor que X% dos jogadores da mesma posição" |
| **Proveniência** | Registro de onde veio um dado e quando foi coletado |
| **RSS** | Formato público em que portais publicam suas manchetes para outros sites lerem |
| **GitHub Pages** | Hospedagem gratuita de sites estáticos do GitHub |
| **GitHub Actions** | Automação do GitHub que publica o site e busca as notícias todo dia |
| **SUS** | System Usability Scale: questionário de 10 itens que dá uma nota de usabilidade de 0 a 100 |
| **WCAG** | Diretrizes internacionais de acessibilidade para a web |
| **Heurísticas de Nielsen** | 10 princípios de usabilidade usados para avaliar interfaces |
| **Estudo piloto** | Área antiga do app com análises detalhadas dos grupos; saiu do menu, mas o código continua |
