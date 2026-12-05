# Auditoria de IHC – Mercado em Campo

Avaliação heurística (Nielsen), leis de UX e WCAG 2.2 sobre o fluxo principal:
**escalar → escolher um titular → ver o pódio → trocar/contratar**.
Cada problema traz a correção aplicada no código.

## 1. Heurísticas de Nielsen

### H1 – Visibilidade do status do sistema
| Problema | Correção |
|---|---|
| Após uma troca, nada indicava que o usuário estava em uma simulação alterada nem quanto já tinha gastado. | Faixa **"Simulação em andamento · N trocas"** com a última troca (A → B · custo). O card de orçamento mostra "R$ X gastos em N contratações". |
| O impacto de uma contratação no orçamento (R$ 15 mi) e na nota média (7,4) só aparecia **depois** de confirmar. | O diálogo de confirmação mostra **antes → depois** do orçamento, da nota média (▲/▼) e dos estrangeiros. |
| As notificações (toasts) eram montadas e desmontadas, e o leitor de tela podia não anunciá-las. | Região `role="status"` / `aria-live="polite"` sempre presente. |

### H4 – Consistência e padrões
| Problema | Correção |
|---|---|
| O card lateral "Ir para a escalação" aparecia **na própria tela de Escalação** (redundante). | O card só aparece fora de Escalação, Troca e Perfil. |
| O mesmo ato tinha vários nomes: "Simular contratação", "Simular troca", "Recomeçar simulação". | Verbos padronizados: **Escalar** (já é do elenco), **Contratar por R$ X** (custa dinheiro), **Trocar por X**, **Restaurar elenco inicial**. |
| A formação ficava escondida em um `<select>`, e o estado ativo não aparecia. | Seletor segmentado acima do campo, com estado ativo (fundo escuro + ✓). |

### H3 – Controle e liberdade do usuário
| Problema | Correção |
|---|---|
| Uma contratação não podia ser desfeita: o usuário precisava recomeçar tudo. | **Desfazer última troca** (devolve titular, orçamento e tira o contratado do elenco), no toast (9 s), na faixa de status e abaixo do campo. |
| Restaurar e limpar a escalação ficavam escondidos em Configurações ou em um link pequeno. | Botões **Restaurar elenco** e **Limpar escalação** abaixo do campo, com confirmação. |
| Trocar de formação exigia abrir o menu. | Um toque no seletor de formação acima do campo. |

### H10 – Ajuda e documentação (IA explicável)
| Problema | Correção |
|---|---|
| A "Nota MC" era um número opaco: o usuário não sabia por que um jogador foi recomendado. | Painel **"Como a nota MC é calculada?"** (`<details>`, acessível por teclado) no pódio e no perfil. Mostra os critérios: encaixe na função 50%, nível esportivo 37,5%, adequação ao projeto 12,5%. Explica também que orçamento e estrangeiros **filtram**, mas não pontuam. |

### H5 – Prevenção de erros
| Problema | Correção |
|---|---|
| Era possível abrir a confirmação de um atleta que estoura o orçamento ou o limite de estrangeiros (01 / 03), e o erro só vinha depois. | No diálogo, a linha que estoura fica destacada (borda, ícone ⚠, texto "acima do limite"), há um alerta `role="alert"` com o motivo, e o botão **Confirmar fica desabilitado**. |
| Ao atingir o limite de estrangeiros não havia aviso preventivo. | O card de estrangeiros entra em estado de alerta: "Limite atingido: só entram brasileiros". |
| No banco, "Indisponível" não dizia o porquê. | O motivo aparece embaixo do botão, ligado por `aria-describedby`. |

## 2. Affordance e leis de UX

| Princípio | Problema | Correção |
|---|---|---|
| Affordance | Os cards dos jogadores no campo pareciam figuras estáticas. | Cursor de mão, anel e elevação no hover, contorno de foco visível no teclado, e a instrução "Toque em um jogador para ver o perfil…" no topo. |
| Lei de Fitts | Os alvos eram pequenos: o link do rodapé tinha 9 px, e as formações ficavam no select. | Jogadores com área mínima de 44 px, botões de ação com 44 px de altura, e formações em botões de 40–44 px. |
| Lei de Hick | As ações do campo eram espalhadas, e a sidebar tinha um atalho duplicado. | Três ações agrupadas abaixo do campo, uma por intenção (desfazer, restaurar, limpar), e sem duplicação na sidebar. |

## 3. Acessibilidade (WCAG 2.2)

| Critério | Problema | Correção |
|---|---|---|
| 1.4.3 Contraste mínimo | "PALMEIRAS · PLANO DE JOGO 4-3-3" estava em **2,4:1** (cor translúcida, 7 px e 5 px). | Cor opaca #eef6e9 com sombra, em 11 px e 9 px (mais de 10:1 sobre o verde). |
| 1.4.3 Contraste mínimo | O texto secundário (`--muted`) estava em 3,96:1 e 4,13:1 sobre branco. | `--muted` passou para #5f6c64 (5,5:1). |
| 1.4.3 / 1.4.4 | A posição no campo tinha 7 px, os motivos de bloqueio 7 px e o rodapé 9 px a 3,3:1. | 9 px ou mais no campo (8 px no celular), motivos com 10 px a 6:1 e rodapé com 12 px. |
| 1.4.1 Uso da cor | O alerta de limite, os bloqueios e a nota dependiam só da cor. | Ícone ⚠, texto explícito ("acima do limite", "Limite atingido") e ▲/▼ na variação da nota. A nota no campo ganhou um ícone de estrela. |
| 4.1.2 Nome, função, valor | O seletor de formação não expunha o estado. | `role="radiogroup"` com `role="radio"` e `aria-checked`. Jogador no campo com `aria-pressed` e um rótulo que inclui a nota MC. |
| 2.4.7 Foco visível | Não havia foco visível nos jogadores do campo. | Contorno de 3 px com deslocamento. |

## 4. Como verificar
- `npm test`: 114 testes, incluindo desfazer, restaurar e nota média (`tests/simulation-control.test.ts`).
- `npx tsc --noEmit` e `npm run build` sem erros.
