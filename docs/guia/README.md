# Guia do Mercado em Campo

Este guia explica o projeto para quem chegou agora: o que o app faz, como ele funciona por dentro, de onde vêm os dados e como a nota e os valores são calculados. Cada seção pode ser lida sozinha.

**Site para testar:** https://cristopherwallau.github.io/Mercado-Em-Campo/ (crie uma conta qualquer; ela fica salva só no seu navegador).

## Seções

| # | Seção | O que você vai entender |
|---|---|---|
| 1 | [O app em 5 minutos](01-o-app.md) | Problema, usuários, as telas e o fluxo de uma troca |
| 2 | [Rodar, testar e publicar](02-rodar-e-publicar.md) | Como abrir no seu computador, rodar os testes e como o site vai para o ar |
| 3 | [Mapa do código](03-mapa-do-codigo.md) | Onde fica cada coisa no repositório |
| 4 | [De onde vêm os dados](04-de-onde-vem-os-dados.md) | Fontes, scripts de coleta e o que é real ou simbólico |
| 5 | [Nota MC e recomendação](05-nota-mc-e-recomendacao.md) | Como a nota é calculada e como o pódio escolhe o recomendado |
| 6 | [Valor de mercado e regressão hedônica](06-valor-de-mercado-e-regressao.md) | Comparáveis, backtest e o modelo de regressão proposto |
| 7 | [Banco de dados](07-banco-de-dados.md) | O modelo de dados, o diagrama ER e como abrir no DBeaver |
| 8 | [IHC: avaliação e testes](08-ihc-avaliacao-e-testes.md) | Avaliação heurística, acessibilidade e o teste com usuários |
| 9 | [Perguntas frequentes e glossário](09-perguntas-frequentes.md) | Respostas curtas para as perguntas da banca |

## Por onde começar

- **Vai apresentar ou responder perguntas:** seções 1, 5, 6, 8 e 9.
- **Vai mexer no código:** seções 2, 3 e 5.
- **Quer entender os dados:** seções 4, 6 e 7.

## Documentos de apoio

Estes documentos registram etapas do projeto e estão na pasta `docs/`:

- [AUDITORIA-IHC.md](../AUDITORIA-IHC.md): a avaliação heurística completa, com cada problema e a correção.
- [ROTEIRO-TESTE-USUARIOS.md](../ROTEIRO-TESTE-USUARIOS.md): roteiro e perguntas do teste com usuários.
- [DADOS-E-AVALIACAO-AUTOMATICA.md](../DADOS-E-AVALIACAO-AUTOMATICA.md): a versão técnica das seções 4, 6 e 7.
- [apresentacao-final.pptx](../apresentacao-final.pptx): os slides da apresentação final.
- [diagrama-er.pdf](../diagrama-er.pdf): o diagrama do banco de dados.
- Histórico do Estudo piloto (área que saiu do menu, mas continua no código): [PROVA-DE-CONCEITO.md](../PROVA-DE-CONCEITO.md), [GRUPOS-INTER.md](../GRUPOS-INTER.md), [REVISAO-METODO-V5.md](../REVISAO-METODO-V5.md), [ANALISE-RODADA-a24ec41d.md](../ANALISE-RODADA-a24ec41d.md), [IMPORTACAO-ESTATISTICAS.md](../IMPORTACAO-ESTATISTICAS.md), [PROSPECCAO-SERIE-B.md](../PROSPECCAO-SERIE-B.md) e [DEFESA-TECNICA-E-ESCALABILIDADE.md](../DEFESA-TECNICA-E-ESCALABILIDADE.md).
