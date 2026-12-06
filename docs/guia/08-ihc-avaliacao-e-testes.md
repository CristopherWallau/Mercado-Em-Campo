# 8. IHC: avaliação e testes

O foco do projeto é **usabilidade e acessibilidade**. O app passou por três etapas de avaliação.

```mermaid
flowchart LR
  A[Protótipo no Figma] --> B[App funcional]
  B --> C[Avaliação heurística<br/>e WCAG 2.2]
  C --> D[Correções]
  D --> E[Teste com usuários]
  E --> F[Próxima versão]
```

## 1. Do Figma ao app

O protótipo começou no [Figma](https://www.figma.com/design/ap9HrNpW4XeXNTPdUwNoVW/Sem-t%C3%ADtulo?node-id=0-1) e virou um app web funcional, publicado no GitHub Pages. Assim o teste com usuários usa dados e interações reais, e não telas paradas.

## 2. Avaliação heurística (especialistas)

Avaliamos o fluxo principal (escalar → escolher titular → pódio → trocar) com as **10 heurísticas de Nielsen**, as leis de UX (Fitts, Hick) e a **WCAG 2.2**. Os principais problemas e correções:

| Heurística | Problema | Correção |
|---|---|---|
| H1 Visibilidade do status | O impacto da troca só aparecia depois de confirmar | Diálogo mostra **antes → depois** do orçamento, da nota média e dos estrangeiros |
| H3 Controle e liberdade | Uma troca não podia ser desfeita | **Desfazer última troca**, além de restaurar e limpar |
| H4 Consistência | O mesmo ato tinha vários nomes | Verbos padronizados: Escalar, Contratar por R$ X, Trocar por X |
| H5 Prevenção de erros | Dava para abrir uma troca que estoura o limite | Linha destacada, alerta e botão de confirmar desabilitado |
| H10 Ajuda | A nota MC era um número opaco | Painel **"Como a nota MC é calculada?"** |

E em acessibilidade:

| Critério WCAG | Antes | Depois |
|---|---|---|
| 1.4.3 Contraste | Texto sobre o campo com 2,4:1 | Mais de 10:1 |
| Lei de Fitts (alvos) | Link de 9 px, formação num menu | Alvos de 44 px, formação em botões |
| 1.4.1 Uso da cor | Bloqueios indicados só pela cor | Ícone ⚠ e texto ("acima do limite") |
| 4.1.2 Nome, função, valor | Formação sem estado para leitor de tela | `radiogroup` com `aria-checked` |
| 2.4.7 Foco visível | Jogadores sem foco no teclado | Contorno de 3 px |

Detalhes completos: [AUDITORIA-IHC.md](../AUDITORIA-IHC.md).

## 3. Teste com usuários

Roteiro completo, perguntas do formulário e como analisar: [ROTEIRO-TESTE-USUARIOS.md](../ROTEIRO-TESTE-USUARIOS.md).

Resumo:

- **Hipóteses:** H1, sucesso na troca pelo recomendado (≥ 80%); H2, entender a recomendação; H3, a prévia evita erros de orçamento ou limite; H4, SUS ≥ 68.
- **Tarefas:** T1 trocar o centroavante pelo recomendado; T2 explicar a recomendação; T3 desfazer; T4 preencher uma vaga com alguém do elenco; T5 achar uma notícia de transferência.
- **Medidas:** sucesso, tempo, erros, pedidos de ajuda, SUS, confiança na recomendação e falas do "pensar em voz alta".
- **Participantes:** de 5 a 8 torcedores que acompanham o mercado.

## Como ajudar no teste

1. Leia o roteiro inteiro antes da primeira sessão.
2. Faça uma **sessão piloto** com alguém da equipe.
3. Em cada sessão, uma pessoa modera (lê o roteiro, não ajuda) e outra observa (cronometra e anota na planilha).
4. Use uma **janela anônima** para cada participante, para que todos comecem do zero.
5. Depois das sessões, preencha os slides de população, análise quantitativa, análise qualitativa e discussão da [apresentação](../apresentacao-final.pptx).
