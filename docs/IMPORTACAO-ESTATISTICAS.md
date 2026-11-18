# Estatísticas em lote no Estudo piloto

Implementado em 18/11/2026. Esta etapa recebe dados estruturados, valida o lote, calcula indicadores derivados e anexa evidências aos estudos. As três notas esportivas, os pesos e as condições financeiras continuam sendo definidos pela equipe; o método de recomendação permanece `recomendacao-esportiva-v5`.

## Como demonstrar

1. Abra **Estudo piloto** e escolha um dos três grupos.
2. Na seção **Estatísticas em lote**, abra **Importar ou atualizar estatísticas**.
3. Use **Baixar modelo dos 15 jogadores**, ou **Carregar exemplo real parcial · Arce**.
4. Clique em **Conferir estatísticas antes de importar** e examine as linhas. Linhas inválidas não podem ser selecionadas.
5. Clique em **Aplicar estatísticas selecionadas**.
6. Abra os argumentos e evidências do jogador para ver totais, valores por 90 minutos e fonte. Notas e custos existentes permanecem iguais.
7. Ao registrar uma nova rodada, o relatório inclui o snapshot dos dados e dos indicadores derivados dos jogadores selecionados.

Também é possível enviar arquivo CSV/TSV ou colar células de uma planilha. A prévia tem páginas de vinte linhas; só as linhas selecionadas são aplicadas. O limite operacional é de 2 MB e dez mil linhas por arquivo, mas os IDs devem pertencer ao catálogo controlado do estudo. Esse limite não significa que já tenhamos dez mil jogadores ou uma medição de capacidade nessa escala.

## Colunas e unidades

O modelo tem os quinze nomes dos grupos da equipe e campos de estatística vazios. Os campos obrigatórios são:

| Coluna | Conteúdo |
| --- | --- |
| `jogador_id` | ID estável do jogador, fornecido no modelo |
| `temporada` | Período a que os totais se referem |
| `competicao` | Competição ou escopo explícito da fonte |
| `minutos` | Total de minutos desse período/competição |
| `fonte` | URL HTTP/HTTPS da origem informada |
| `consultado_em` | Data de consulta, em AAAA-MM-DD; não pode ser futura |

Também é obrigatório preencher pelo menos um indicador. `jogador` é informativo, mas quando preenchido deve corresponder ao ID. `jogos` é opcional. O modelo oferece totais de gols, gols sem pênaltis, assistências, xG, xA, passes para finalização, passes progressivos, interceptações, recuperações, duelos aéreos/disputados/ganhos e duelos no chão/disputados/ganhos.

Escolha o formato numérico: brasileiro (`2.525` e `1,5`) ou inglês (`2,525` e `1.5`). Informe totais, não valores já divididos por 90 ou percentuais. Contagens precisam ser inteiras; xG e xA aceitam decimais. Zero informado é válido; campo vazio permanece desconhecido.

O importador rejeita, entre outros casos, ID desconhecido, nome incompatível, duplicata de jogador no lote, URL insegura, data inexistente/futura, número negativo, gols sem pênaltis maiores que os gols totais e duelos ganhos maiores que os disputados. A validação de URL é sintática: não confirma automaticamente que a página sustenta os números.

## O que é calculado

- Valor por 90 minutos = `total × 90 / minutos`, somente quando o total foi informado e os minutos são positivos.
- Sucesso em duelos = `ganhos × 100 / disputados`, somente com ambos informados e denominador positivo.
- Com zero minutos ou denominador ausente/zero, o derivado fica desconhecido, sem divisão por zero.
- Menos de 450 minutos gera um aviso operacional de amostra pequena. O limiar não é calibração estatística nem determina nota ou bloqueio.

O cálculo não normaliza ligas entre si, não corrige automaticamente função ou qualidade dos adversários e não transforma os totais em uma nota esportiva. O analista precisa considerar período, competição, minutos e papel tático.

## Reaproveitamento e preservação

Os dados são guardados no navegador, separados por conta e clube, em uma base de observações compartilhada entre os grupos desse mesmo contexto. Ao abrir outro grupo, dados salvos são anexados quando não existe um snapshot próprio. Notas contextuais não são copiadas entre funções.

Quando um grupo já tem estatísticas, uma importação exige marcar **Permitir substituir estatísticas existentes**. Uma atualização da base não troca silenciosamente o snapshot de outra análise: **Atualizar grupo com a base salva** permite reaproveitá-la explicitamente, com a mesma autorização quando necessário. Nesta versão, há um registro corrente de período/competição por jogador na base; a troca de período substitui esse registro mediante autorização. Relatórios exportados conservam os snapshots anteriores.

Aplicar dados encerra a rodada exibida e limpa as escolhas, seguindo o protocolo já existente. As notas, os argumentos, as fontes editoriais, os custos, a disponibilidade e os pesos continuam preservados. A nova evidência precisa ser revisada pela equipe antes de registrar outra rodada. O último relatório continua disponível para exportação, com a política de histórico já documentada.

O salvamento é local: não sincroniza estatísticas entre computadores ou contas. Para transportar as estatísticas, use o arquivo de origem e os relatórios. Há prévia e validação do lote selecionado antes da aplicação; se uma linha selecionada é inválida, o lote selecionado não é aplicado parcialmente.

## Exemplo real parcial

O arquivo [exemplo-estatisticas-arce.csv](../public/dados/exemplo-estatisticas-arce.csv) contém somente Alex Arce: **35 jogos, 2.525 minutos, 20 gols e uma assistência** na temporada 2026, conforme a [página oficial do Independiente Rivadavia](https://csir.com.ar/plantel/alex-arce), consultada em 18/11/2026. O escopo da competição é o da própria página do clube; não se atribui o total apenas ao campeonato nacional. Os campos não publicados, como xG, permanecem vazios. A taxa de gols resultante é aproximadamente 0,71 por 90 minutos.

O arquivo não é uma coleta automática recorrente nem uma base completa dos quinze atletas. O [modelo vazio](../public/dados/modelo-estatisticas-15.csv) identifica os quinze e não inventa estatísticas para preencher os restantes. Fixtures sintéticas existem apenas nos testes e são rotuladas como tais.

## O que esta etapa permite defender

Já podemos demonstrar uma entrada em lote ligada ao piloto, validação, padronização de unidades, derivados automáticos, reaproveitamento entre grupos e exportação das evidências. Isso reduz a repetição do tratamento de dados; a economia de tempo humano ainda deve ser medida.

Ainda faltam uma fonte atualizável com cobertura e uso permitido, um conector de coleta, regras justificadas para notas derivadas por função e avaliação em casos novos. A existência do importador não demonstra atualização automática de preço, estatísticas completas ou recomendação validada para todo o mercado.
