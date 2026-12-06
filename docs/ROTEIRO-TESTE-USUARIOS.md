# Roteiro do teste com usuários – Mercado em Campo

Este roteiro segue a estrutura de um formulário de pesquisa de usabilidade: consentimento, perfil, uso da ferramenta e questionários padronizados. A diferença é que, em vez de uso livre, o participante faz **tarefas guiadas**. Assim dá para medir sucesso, tempo e erros e testar as hipóteses da apresentação.

- **Site do teste:** https://cristopherwallau.github.io/Mercado-Em-Campo/
- **Duração:** de 20 a 25 minutos por participante.
- **Participantes:** de 5 a 8 pessoas do público-alvo (torcedores que acompanham o mercado da bola). Cinco já revelam a maior parte dos problemas de usabilidade.
- **Equipe por sessão:** 1 moderador (lê o roteiro e não ajuda) e 1 observador (cronometra e anota). Com pouca gente, uma pessoa só pode gravar a tela e anotar depois.
- **Material:** o formulário (Google Forms) e a planilha do observador (seção 6).

## Hipóteses que o teste verifica

| Hipótese | Como medir |
|---|---|
| **H1** – Com o pódio, ao menos 80% trocam um titular pelo substituto recomendado sem ajuda. | Sucesso sem ajuda na T1 |
| **H2** – Com o painel da nota MC, os participantes explicam por que um jogador foi recomendado. | Resposta da T2 avaliada pelo observador + pergunta 4.2 |
| **H3** – A prévia antes → depois evita contratações que estouram orçamento ou limite. | Erros de restrição em todas as tarefas |
| **H4** – Usabilidade acima da média (SUS ≥ 68). | Nota SUS (seção 3.3) |

- **Variáveis independentes:** a tarefa (T1 a T5) e o perfil do participante (joga fantasy ou não).
- **Variáveis dependentes:** sucesso, tempo, erros, pedidos de ajuda, nota SUS e confiança na recomendação.

---

## 1. Antes da sessão (moderador)

1. Abra o site em uma **janela anônima** (ou limpe os dados do site), para que cada participante comece do zero.
2. Crie a conta do participante com um e-mail fictício (ex.: `p1@teste.com`) e o **Internacional** como time. Assim as tarefas partem sempre do mesmo elenco.
3. Deixe a tela de escalação aberta, sem nenhuma troca feita.
4. Teste o cronômetro e, se for gravar a tela, peça autorização no termo.

> As contas ficam salvas só naquele navegador. Nada é enviado para servidor.

## 2. Fala de abertura (ler para o participante)

> "Obrigado por participar. Estamos testando o **app**, não você: se algo der errado, a culpa é do app, e isso é exatamente o que queremos descobrir. Vou pedir algumas tarefas. Tente fazer sozinho e, enquanto faz, **pense em voz alta**: diga o que está procurando, o que espera que aconteça e o que te confundiu. Eu não vou poder ajudar durante as tarefas, mas no fim conversamos. Você pode parar quando quiser."

---

## 3. Perguntas do formulário (Google Forms)

Copie as seções abaixo para um Google Forms. Os campos marcados com * são obrigatórios.

### Seção 1 – Termo de consentimento

Texto da seção:

> Você está sendo convidado a usar e avaliar o protótipo **Mercado em Campo**, desenvolvido como trabalho da disciplina de Interação Humano-Computador. A pesquisa tem três partes: (1) perguntas sobre o seu perfil, (2) algumas tarefas no protótipo e (3) questionários sobre a sua experiência.
>
> Não pedimos dados pessoais sensíveis, e as respostas são anônimas. Os dados serão usados apenas neste trabalho e descartados ao final da disciplina. Você pode desistir a qualquer momento; nesse caso, suas respostas não serão usadas.

- **Você concorda em participar desta pesquisa?** * (Sim / Não; se marcar "Não", o formulário termina)
- **Você autoriza a gravação da tela durante as tarefas (sem áudio do rosto)?** (Sim / Não)

### Seção 2 – Perfil do participante

1. **Código do participante** * (resposta curta; o moderador informa: P1, P2…)
2. **Idade** * (resposta curta)
3. **Escolaridade** * (Ensino médio / Graduação incompleta / Graduação completa / Pós-graduação / Outro)
4. **Para qual time você torce?** (resposta curta)
5. **Com que frequência você acompanha notícias de contratações do futebol?** * (Nunca / Raramente / Algumas vezes por mês / Toda semana / Todos os dias)
6. **Você joga Cartola FC ou outro fantasy game de futebol?** * (Nunca joguei / Já joguei / Jogo atualmente)
7. **Quais apps ou sites de futebol você usa?** (caixas: ge / Sofascore / FotMob / Transfermarkt / Cartola / OneFootball / Nenhum / Outro)
8. **Em qual aparelho você está fazendo o teste?** * (Computador / Celular / Tablet)

### Seção 3 – Tarefas no protótipo

Texto da seção:

> Abra o protótipo na tela preparada pelo moderador. Faça uma tarefa de cada vez, pensando em voz alta. Depois de cada uma, marque como foi.

Para **cada tarefa**, crie duas perguntas:
- **Como foi a tarefa?** * (Consegui sozinho / Consegui com ajuda / Não consegui)
- **Quão fácil foi?** * (escala de 1 = muito difícil a 5 = muito fácil). Esta é a pergunta única de facilidade (SEQ).

| Tarefa | Enunciado para o participante | Sucesso quando… |
|---|---|---|
| **T1** | "O técnico quer um centroavante melhor. Troque o centroavante do Internacional pelo jogador que o app recomenda." | Mikael entra no lugar de Alerrandro e a contratação é confirmada. |
| **T2** | "Explique, com suas palavras, por que o app recomendou esse jogador." *(resposta curta no formulário)* | A pessoa cita a nota MC **e** pelo menos um critério (encaixe, nível ou projeto) ou o orçamento. |
| **T3** | "Você se arrependeu. Desfaça a última troca." | Alerrandro volta ao time e o orçamento volta a R$ 15 mi. |
| **T4** | "Tire o Thiago Maia do time (mande para o banco) e coloque no lugar alguém que já está no elenco, sem gastar dinheiro." | A vaga é preenchida com um reserva e o orçamento continua em R$ 15 mi. |
| **T5** | "Encontre uma notícia sobre contratações do seu time." | Abre a página Notícias e usa o filtro Transferências ou abre uma notícia de transferência. |

> **T2 também aparece na Seção 4.** Na T2, a pessoa escreve a explicação. Depois o observador classifica a resposta como correta, parcial ou incorreta.

### Seção 4 – Questionários sobre a experiência

#### 4.1 System Usability Scale (SUS)

Escala de 1 (discordo totalmente) a 5 (concordo totalmente). Use uma **grade de múltipla escolha** com as 10 linhas, **na ordem abaixo** (não embaralhe):

1. Eu acho que gostaria de usar este sistema com frequência.
2. Eu achei o sistema desnecessariamente complexo.
3. Eu achei o sistema fácil de usar.
4. Eu acho que precisaria da ajuda de uma pessoa com conhecimentos técnicos para usar o sistema.
5. Eu acho que as várias funções do sistema estão muito bem integradas.
6. Eu acho que o sistema apresenta muita inconsistência.
7. Eu imagino que as pessoas aprenderão a usar este sistema rapidamente.
8. Eu achei o sistema atrapalhado de usar.
9. Eu me senti confiante ao usar o sistema.
10. Eu precisei aprender várias coisas novas antes de conseguir usar o sistema.

#### 4.2 Perguntas específicas do Mercado em Campo

Escala de 1 (discordo totalmente) a 5 (concordo totalmente):

1. Eu entendi o que é a nota MC.
2. Eu entendi por que o app recomendou aquele jogador.
3. Eu confiaria na recomendação do app para opinar sobre uma contratação.
4. Antes de confirmar, ficou claro quanto a troca ia custar e como ia mudar o time.
5. Ficou claro por que alguns jogadores não podiam ser contratados (orçamento ou limite de estrangeiros).
6. Eu me senti seguro para testar trocas, porque sabia que podia desfazer.
7. Os textos e os números estavam fáceis de ler.

#### 4.3 Perguntas abertas

1. **O que você mais gostou no app?**
2. **O que te confundiu ou atrapalhou?**
3. **Se pudesse mudar uma coisa, o que mudaria?**
4. **Você usaria o app? Em que situação?**

---

## 4. Entrevista final (moderador, de 2 a 3 minutos)

Pergunte e anote; não precisa estar no formulário:
- "Teve algum momento em que você não sabia o que fazer? Qual?"
- "O que você achou do pódio de substitutos?"
- "O painel 'Como a nota MC é calculada?' ajudou? Você chegou a abrir?"
- Retome algo que o observador anotou: "Na tarefa X você hesitou em… O que estava pensando?"

## 5. Regras para o moderador

- **Não ajude** durante as tarefas. Se a pessoa travar por mais de 2 minutos ou pedir para desistir, marque "com ajuda" (se você deu uma dica) ou "não conseguiu", e passe para a próxima.
- Se ela ficar em silêncio, pergunte: "O que você está pensando agora?"
- Não explique o app antes das tarefas, nem diga se ela acertou durante o teste.
- Use sempre as mesmas palavras dos enunciados.

## 6. Planilha do observador

Crie uma planilha com uma linha por participante e tarefa:

| Participante | Tarefa | Início | Fim | Tempo (s) | Resultado (sozinho / com ajuda / não) | Erros | Pedidos de ajuda | Tentou contratar fora do limite? | Observações / falas |
|---|---|---|---|---|---|---|---|---|---|
| P1 | T1 | | | | | | | | |

**O que conta como erro:** clicar em algo que não leva ao objetivo e precisar voltar, confirmar a ação errada ou tentar contratar alguém que estoura o orçamento ou o limite. Anote cada erro com uma frase curta (ex.: "abriu Mercado em vez de tocar no jogador").

**Severidade dos problemas** (para a discussão): 1 = cosmético, 2 = pequeno (atrasa), 3 = grave (exige ajuda), 4 = impede a tarefa.

---

## 7. Como analisar os dados

### Nota SUS por participante

Para cada participante:
- itens ímpares (1, 3, 5, 7, 9): resposta − 1;
- itens pares (2, 4, 6, 8, 10): 5 − resposta;
- some os 10 valores e multiplique por 2,5. O resultado vai de 0 a 100.

No Google Sheets, com as respostas de 1 a 10 nas colunas B a K:

```
=((B2-1)+(5-C2)+(D2-1)+(5-E2)+(F2-1)+(5-G2)+(H2-1)+(5-I2)+(J2-1)+(5-K2))*2,5
```

Média ≥ 68 confirma a H4. Como referência, cerca de 80 é "bom" e 85 ou mais é "excelente".

### Tarefas

- **Taxa de sucesso** = quem conseguiu sozinho ÷ total. Mostre por tarefa num gráfico de barras.
- **Tempo:** com poucos participantes, use a **mediana** (a média distorce com um caso lento).
- **H1:** sucesso sem ajuda na T1 ≥ 80%.
- **H2:** respostas da T2 classificadas como corretas + média da pergunta 4.2.2.
- **H3:** quantas vezes alguém tentou contratar fora do limite e o app impediu, contra quantas vezes passou.

### Qualitativo

1. Passe todas as falas e respostas abertas para post-its (ou linhas da planilha).
2. Agrupe as parecidas em temas (diagrama de afinidade). Exemplos: "entendimento da nota", "restrições", "navegação".
3. Para cada tema, conte quantos participantes citaram e escolha uma fala representativa.
4. Liste os problemas com severidade e uma correção proposta. Isso vai para o slide de discussão.

### Onde cada dado entra na apresentação

| Slide | Dado |
|---|---|
| População | Seção 2 do formulário (N, idade, fantasy, aparelho) |
| Análise quantitativa | Planilha do observador (sucesso, tempo, erros) + SUS + pergunta 4.2.3 (confiança) |
| Análise qualitativa | Falas do pensar em voz alta, perguntas abertas e entrevista |
| Discussão | Problemas com severidade + o que funcionou |
| Limitações | Tamanho e recrutamento da amostra, ambiente do teste |

## 8. Antes de começar: sessão piloto

Faça o teste completo com **uma pessoa do grupo ou um colega** antes dos participantes reais. Confira se:
- os enunciados são entendidos sem explicação extra;
- o formulário leva menos de 10 minutos;
- o site abre no aparelho escolhido.

Os dados do piloto **não entram** na análise.
