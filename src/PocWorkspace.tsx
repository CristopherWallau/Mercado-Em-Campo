import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Download,
  ExternalLink,
  LockKeyhole,
} from "lucide-react";
import { initialState, foreignCount } from "./domain";
import { money } from "./ui";
import {
  initialPoc,
  parsePoc,
  pocPlayers,
  pocCriteria,
  pocRubrics,
  pocProblems,
  pocCases,
  recordPocRound,
  pocSummary,
  pocReport,
} from "./poc";
import type { PocConfig, PocCriterion, PocInput, PocRound } from "./poc";

const score = (v: number | null) =>
  v === null
    ? "Pendente"
    : v.toLocaleString("pt-BR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
function download(value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "prova-de-conceito-recomendacao.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function PocWorkspace({ storageKey }: { storageKey: string }) {
  const clubId = "inter";
  return (
    <section className="poc-workspace">
      <div className="panel poc-intro">
        <ClipboardCheck size={26} />
        <div>
          <span className="eyebrow">PROVA DE CONCEITO · 5 A 8 JOGADORES</span>
          <h2>Uma recomendação que dá para explicar.</h2>
          <p>
            Uma vaga de centroavante no 4–3–3, para resultado imediato. Compare
            manter o titular, aproveitar o banco ou contratar. As escolhas da
            equipe serão registradas antes de revelar o ranking.
          </p>
          <p>
            <strong>Internacional · centroavante · resultado imediato</strong>
          </p>
        </div>
      </div>
      <PocStudy
        key={clubId + storageKey}
        clubId={clubId}
        storageKey={`${storageKey}:${clubId}`}
      />
    </section>
  );
}
function PocStudy({
  clubId,
  storageKey,
}: {
  clubId: string;
  storageKey: string;
}) {
  const key = `mercado-em-campo:poc:v1:${storageKey}`;
  const [config, setConfig] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const c = parsePoc(JSON.parse(raw));
        if (c.clubId === clubId) return c;
      }
    } catch {
      /* invalid drafts are not applied */
    }
    return initialPoc(clubId);
  });
  const [assessor, setAssessor] = useState("");
  const [choices, setChoices] = useState<
    Record<string, { expectedId: string; reason: string }>
  >({});
  const [declared, setDeclared] = useState(false);
  const [round, setRound] = useState<PocRound | null>(null);
  const [caseId, setCase] = useState("base");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    if (round)
      document
        .getElementById("poc-results")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [round]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(parsePoc(config)));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [config, key]);
  const base = initialState(clubId);
  const selected = pocPlayers.filter((p) => config.selected.includes(p.id));
  const problems = pocProblems(config);
  const cases = pocCases(config);
  const summary = round ? pocSummary(round) : null;
  const result = round?.cases.find((c) => c.id === caseId) ?? round?.cases[0];
  function update(next: PocConfig) {
    setConfig(next);
    setChoices({});
    setDeclared(false);
    setRound(null);
    setError("");
  }
  function changeInput(id: string, field: keyof PocInput, value: string) {
    const parsed = ["note", "source"].includes(field)
      ? value
      : value === ""
        ? null
        : Number(value);
    update({
      ...config,
      inputs: {
        ...config.inputs,
        [id]: { ...config.inputs[id], [field]: parsed },
      },
    });
  }
  return (
    <>
      <div className="poc-scope panel">
        <strong>O que estamos testando</strong>
        <p>
          A recomendação usa restrições primeiro e uma soma ponderada depois.
          Não precisamos prever preço de mercado: taxa e despesas são hipóteses
          de orçamento definidas pela equipe. As notas esportivas começam
          vazias. O estudo fica salvo neste navegador, separado da escalação e
          do orçamento do app.
        </p>
        <p>
          Ao mudar dados, pesos ou seleção, a rodada atual é encerrada e as
          escolhas precisam ser registradas novamente. Exporte cada rodada antes
          de editar, se quiser preservá-la.{" "}
          {saved
            ? "Rascunho salvo neste navegador."
            : "Não foi possível salvar o rascunho; mantenha esta tela aberta."}
        </p>
      </div>
      <section className="panel poc-prepare">
        <span className="eyebrow">1 · PREPARAR O ESTUDO</span>
        <h2>Defina o contexto e os critérios.</h2>
        <div className="poc-form-grid">
          <label>
            Responsável pelas avaliações
            <input
              aria-label="Responsável pelas avaliações do estudo"
              value={config.analyst}
              maxLength={100}
              onChange={(e) => update({ ...config, analyst: e.target.value })}
            />
          </label>
          <label>
            Orçamento inicial <span>R$ milhões · hipótese</span>
            <input
              aria-label="Orçamento da prova de conceito"
              type="number"
              min="0"
              max="10000"
              step="any"
              value={config.budget}
              onChange={(e) =>
                update({ ...config, budget: Number(e.target.value) })
              }
            />
          </label>
          <label>
            Limite de estrangeiros
            <input
              aria-label="Limite de estrangeiros do estudo"
              type="number"
              min="0"
              max="11"
              step="1"
              value={config.foreignLimit}
              onChange={(e) =>
                update({ ...config, foreignLimit: Number(e.target.value) })
              }
            />
          </label>
        </div>
        <p>
          A escalação de referência tem {foreignCount(base)} jogadores
          classificados como estrangeiros na simulação; o titular é brasileiro.
          O elenco e os países usam o recorte cadastrado no app. A formação e a
          vaga ficam fixas durante o estudo. Estar no elenco não garante
          encaixe; apenas dispensa desembolso inicial de contratação.
        </p>
        <div className="poc-weight-grid">
          {(Object.entries(pocCriteria) as [PocCriterion, string][]).map(
            ([k, label]) => (
              <label key={k}>
                Peso de {label}
                <input
                  aria-label={`Peso de ${label} no estudo`}
                  type="number"
                  min="0"
                  max="100"
                  value={config.weights[k]}
                  onChange={(e) =>
                    update({
                      ...config,
                      weights: {
                        ...config.weights,
                        [k]: Number(e.target.value),
                      },
                    })
                  }
                />
                <small>
                  {Object.values(config.weights).reduce((s, v) => s + v, 0) > 0
                    ? Math.round(
                        (config.weights[k] /
                          Object.values(config.weights).reduce(
                            (s, v) => s + v,
                            0,
                          )) *
                          100,
                      )
                    : 0}
                  % efetivos
                </small>
              </label>
            ),
          )}
        </div>
        <details className="poc-rubrics">
          <summary>Régua de avaliação e fórmula</summary>
          <p>
            Os pesos iniciais (40/30/20/10) são uma escolha inicial do estudo,
            não pesos cientificamente calibrados. Antes de preencher, definam o
            papel esperado do centroavante, o período de observação e o nível
            exigido. Dois avaliadores devem usar a mesma régua.
          </p>
          {Object.entries(pocRubrics).map(([k, text]) => (
            <p key={k}>
              <strong>{pocCriteria[k as PocCriterion]}:</strong> {text}
            </p>
          ))}
          <p>
            <strong>Custo no orçamento:</strong> 10 × (1 − desembolso ÷
            orçamento), limitado entre 0 e 10. Desembolso zero recebe 10; sem
            orçamento, custo positivo recebe 0 e fica bloqueado. Taxa + despesas
            compõem o desembolso. Custos maiores que o orçamento e restrições de
            país/estrangeiros impedem a recomendação, independentemente da nota.
          </p>
          <p>
            <strong>Nota final:</strong> soma de nota × peso, dividida pela soma
            dos pesos. Dados necessários ausentes deixam a análise pendente.
            Critérios separam função, qualidade, desembolso e projeto para
            reduzir repetição do mesmo julgamento. Empates no topo são mostrados
            como empates.
          </p>
          <a
            href="https://knowledge-for-policy.ec.europa.eu/composite-indicators/toolkit_en/navigation-page/10-step-guide_en/step-8-sensitivity-analysis_en"
            target="_blank"
            rel="noreferrer"
          >
            Referência metodológica sobre sensibilidade
            <ExternalLink size={12} />
          </a>
        </details>
      </section>
      <section className="panel poc-data">
        <span className="eyebrow">2 · ANALISAR O GRUPO</span>
        <h2>{config.selected.length} de 8 centroavantes selecionados.</h2>
        <p>
          O titular fica no grupo para permitir a decisão de manter. Escolha de
          cinco a oito jogadores. Preencha notas da equipe e argumentos para os
          selecionados; os custos externos são hipóteses, não cotações reais.
        </p>
        <div className="bulk-table-scroll">
          <table>
            <thead>
              <tr>
                <th>USAR</th>
                <th>JOGADOR</th>
                <th>ENCAIXE · 0–10</th>
                <th>ESPORTE · 0–10</th>
                <th>PROJETO · 0–10</th>
                <th>TAXA · R$ MI</th>
                <th>DESPESAS · R$ MI</th>
              </tr>
            </thead>
            <tbody>
              {pocPlayers.map((p) => {
                const i = config.inputs[p.id];
                const checked = config.selected.includes(p.id);
                const owned = base.squadIds.includes(p.id);
                return (
                  <tr key={p.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Incluir ${p.name} no estudo`}
                        checked={checked}
                        disabled={p.id === base.lineup.st}
                        onChange={(e) =>
                          update({
                            ...config,
                            selected: e.target.checked
                              ? [...config.selected, p.id]
                              : config.selected.filter((id) => id !== p.id),
                          })
                        }
                      />
                    </td>
                    <td>
                      <strong>{p.name}</strong>
                      <small>
                        {p.club} ·{" "}
                        {p.country === "--" ? "País pendente" : p.country}
                        {p.id === base.lineup.st
                          ? " · titular"
                          : owned
                            ? " · banco"
                            : ""}
                      </small>
                    </td>
                    {(["tactical", "quality", "project"] as const).map((k) => (
                      <td key={k}>
                        <input
                          type="number"
                          aria-label={`${pocCriteria[k]} de ${p.name} no estudo`}
                          min="0"
                          max="10"
                          step="0.1"
                          value={i[k] ?? ""}
                          disabled={!checked}
                          onChange={(e) => changeInput(p.id, k, e.target.value)}
                        />
                      </td>
                    ))}
                    {(["fee", "extras"] as const).map((k) => (
                      <td key={k}>
                        {owned ? (
                          <span>Elenco próprio · 0</span>
                        ) : (
                          <input
                            type="number"
                            aria-label={`${k === "fee" ? "Taxa" : "Despesas"} de ${p.name} no estudo`}
                            min="0"
                            max="10000"
                            step="any"
                            value={i[k] ?? ""}
                            disabled={!checked}
                            onChange={(e) =>
                              changeInput(p.id, k, e.target.value)
                            }
                          />
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="poc-evidence-inputs">
          {selected.map((p) => (
            <details key={p.id} open>
              <summary>Argumentos e evidências · {p.name}</summary>
              <label>
                Argumentos da avaliação
                <textarea
                  aria-label={`Argumentos de ${p.name} no estudo`}
                  value={config.inputs[p.id].note}
                  maxLength={2000}
                  rows={3}
                  onChange={(e) => changeInput(p.id, "note", e.target.value)}
                  placeholder="Explique as notas e eventuais incertezas. Identifique o período e as evidências observadas."
                />
              </label>
              <label>
                Link da evidência{" "}
                <span>opcional para julgamento da equipe</span>
                <input
                  aria-label={`Evidência de ${p.name} no estudo`}
                  type="url"
                  value={config.inputs[p.id].source}
                  maxLength={2000}
                  onChange={(e) => changeInput(p.id, "source", e.target.value)}
                  placeholder="https://…"
                />
              </label>
              {p.source && (
                <a href={p.source} target="_blank" rel="noreferrer">
                  Perfil cadastrado do jogador
                  <ExternalLink size={12} />
                </a>
              )}
            </details>
          ))}
        </div>
        {problems.length > 0 && (
          <details className="poc-pending">
            <summary>{problems.length} pendências antes da avaliação</summary>
            <ul>
              {problems.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </details>
        )}
      </section>
      {!round && (
        <section className="panel poc-human">
          <div className="poc-section-heading">
            <LockKeyhole size={22} />
            <div>
              <span className="eyebrow">3 · AVALIAÇÃO PRÉVIA DA EQUIPE</span>
              <h2>Escolha antes de ver o ranking.</h2>
            </div>
          </div>
          <p>
            Um integrante prepara os dados; outro registra quem escolheria em
            cada cenário e explica por quê. Não ajustem os pesos depois de ver
            as respostas para apresentar uma concordância maior. Se isso
            acontecer, tratem a mudança como outra rodada de desenvolvimento.
          </p>
          <label>
            Quem está fazendo a avaliação independente?
            <input
              aria-label="Avaliador independente do estudo"
              value={assessor}
              maxLength={100}
              onChange={(e) => setAssessor(e.target.value)}
            />
          </label>
          <div className="poc-case-choices">
            {cases.map((c) => (
              <article key={c.id}>
                <h3>{c.label}</h3>
                <p>
                  Orçamento: {money(c.config.budget)} · limite de estrangeiros:{" "}
                  {c.config.foreignLimit}. Pesos:{" "}
                  {(Object.keys(pocCriteria) as PocCriterion[])
                    .map((k) => `${pocCriteria[k]} ${c.config.weights[k]}`)
                    .join(" / ")}
                  .
                </p>
                <label>
                  Sua escolha
                  <select
                    aria-label={`Escolha da equipe em ${c.label}`}
                    value={choices[c.id]?.expectedId ?? ""}
                    onChange={(e) =>
                      setChoices({
                        ...choices,
                        [c.id]: {
                          expectedId: e.target.value,
                          reason: choices[c.id]?.reason ?? "",
                        },
                      })
                    }
                  >
                    <option value="">Escolher antes de ver o resultado…</option>
                    {selected.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.id === base.lineup.st ? " · manter titular" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Justificativa da escolha
                  <textarea
                    aria-label={`Justificativa da equipe em ${c.label}`}
                    value={choices[c.id]?.reason ?? ""}
                    maxLength={1000}
                    rows={2}
                    onChange={(e) =>
                      setChoices({
                        ...choices,
                        [c.id]: {
                          expectedId: choices[c.id]?.expectedId ?? "",
                          reason: e.target.value,
                        },
                      })
                    }
                  />
                </label>
              </article>
            ))}
          </div>
          <label className="poc-declaration">
            <input
              type="checkbox"
              checked={declared}
              onChange={(e) => setDeclared(e.target.checked)}
            />
            Registrei estas escolhas antes de consultar o ranking desta rodada.
          </label>
          <button
            className="button primary"
            disabled={problems.length > 0}
            onClick={() => {
              try {
                const next = recordPocRound(
                  config,
                  assessor,
                  cases.map((c) => ({
                    caseId: c.id,
                    expectedId: choices[c.id]?.expectedId ?? "",
                    reason: choices[c.id]?.reason ?? "",
                  })),
                  declared,
                );
                setRound(next);
                setError("");
                setCase("base");
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          >
            Registrar rodada e revelar resultados
          </button>
          {error && (
            <p className="bulk-notice error" role="alert">
              {error}
            </p>
          )}
        </section>
      )}
      {round && summary && result && (
        <section className="panel poc-results" id="poc-results">
          <span className="eyebrow">4 · RESULTADOS REGISTRADOS</span>
          <h2>Concordância e explicação da decisão.</h2>
          <p>
            Preparação: {round.config.analyst} · avaliação: {round.assessor}.
            Declaração de avaliação prévia registrada. O resultado é descritivo:
            cinco cenários do mesmo grupo não são cinco amostras independentes.
          </p>
          <div className="poc-metrics">
            <article>
              <strong>
                {summary.agreement}/{summary.total}
              </strong>
              <span>Escolhas coincidem com o topo</span>
            </article>
            <article>
              <strong>
                {summary.stable}/{summary.variations}
              </strong>
              <span>Variações de peso mantêm o mesmo topo</span>
            </article>
            <article>
              <strong>{summary.ties}</strong>
              <span>Cenários com empate no topo</span>
            </article>
          </div>
          <button
            className="button secondary"
            onClick={() => download(pocReport(round))}
          >
            <Download size={15} />
            Exportar relatório da rodada
          </button>
          <div className="poc-comparisons">
            {round.cases.map((c) => (
              <article key={c.id}>
                <h3>{c.label}</h3>
                <p>
                  Equipe:{" "}
                  <strong>
                    {pocPlayers.find((p) => p.id === c.expectedId)!.name}
                  </strong>{" "}
                  · modelo:{" "}
                  <strong>
                    {c.topIds
                      .map((id) => pocPlayers.find((p) => p.id === id)!.name)
                      .join(" / ") || "Sem recomendação completa"}
                  </strong>
                  .
                </p>
                <span className={c.agreement ? "bulk-ok" : "poc-disagreement"}>
                  {c.agreement ? "Concordância" : "Divergência para discutir"}
                </span>
                <p>Justificativa prévia: {c.reason}</p>
              </article>
            ))}
          </div>
          <label>
            Detalhar um cenário
            <select
              aria-label="Cenário detalhado do estudo"
              value={result.id}
              onChange={(e) => setCase(e.target.value)}
            >
              {round.cases.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <p>
            Em empate, a escolha é aceita se estiver entre os empatados no topo.
            Na ordenação da tabela, o titular é preservado entre notas iguais e
            opções viáveis; isso não elimina o empate.
          </p>
          <div className="bulk-table-scroll">
            <table>
              <thead>
                <tr>
                  <th>JOGADOR</th>
                  <th>NOTA</th>
                  <th>ENCAIXE</th>
                  <th>ESPORTE</th>
                  <th>CUSTO</th>
                  <th>PROJETO</th>
                  <th>DESEMBOLSO</th>
                  <th>VIABILIDADE</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.name}</strong>
                      {r.current && <small>Titular atual</small>}
                    </td>
                    <td>{score(r.score)}</td>
                    {(
                      [
                        "tactical",
                        "quality",
                        "affordability",
                        "project",
                      ] as PocCriterion[]
                    ).map((k) => (
                      <td key={k}>{score(r.parts[k])}</td>
                    ))}
                    <td>{r.cost === null ? "Pendente" : money(r.cost)}</td>
                    <td>{r.reasons.join(" · ") || "Viável"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details className="poc-rubrics" open>
            <summary>Testes de lógica e análise de sensibilidade</summary>
            <p>
              Estes testes verificam o comportamento do algoritmo; não
              substituem a avaliação humana nem provam acerto esportivo.
            </p>
            <ul>
              {round.checks.map((c) => (
                <li key={c.label}>
                  {c.pass ? "✓" : "Falhou"} {c.label}
                </li>
              ))}
            </ul>
            <p>
              Alteramos um peso por vez em −20% e +20%, mantendo os dados. O
              topo é considerado estável apenas se o conjunto de empatados
              também permanece igual.
            </p>
            <ul>
              {round.sensitivity.map((s) => (
                <li key={s.criterion + s.factor}>
                  {pocCriteria[s.criterion]} {s.factor < 1 ? "−20%" : "+20%"}:{" "}
                  {s.topIds
                    .map((id) => pocPlayers.find((p) => p.id === id)!.name)
                    .join(" / ") || "Pendente"}{" "}
                  · {s.stable ? "topo preservado" : "topo mudou"}
                </li>
              ))}
            </ul>
          </details>
          <p className="poc-limit">
            Esta rodada avalia coerência das regras e alinhamento com escolhas
            declaradas da equipe. Não valida previsão de preço, desempenho
            futuro ou capacidade de generalizar a outros clubes. O relatório
            preserva entradas, hipóteses, pesos, escolhas e resultados
            originais; exporte antes de iniciar alterações.
          </p>
        </section>
      )}
    </>
  );
}
