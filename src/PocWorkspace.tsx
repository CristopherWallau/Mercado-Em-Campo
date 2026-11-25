import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  ExternalLink,
} from "lucide-react";
import { safeSource } from "./domain";
import {
  initialPoc,
  initialPocStudy,
  pocBase,
  pocForeignCount,
  applyPocUserFee,
  pocCandidates,
  pocInitialGroup,
  parsePoc,
  pocPlayers,
  pocCriteria,
  pocSportCriteria,
  pocSportWeights,
  pocRubrics,
  pocProblems,
} from "./poc";
import {
  availabilityFor,
  availabilityLabels,
  availabilityDecision,
} from "./poc-availability";
import type { PocAvailability } from "./poc-availability";
import { todayInBrazil } from "./valuation";
import { pocProspects } from "./poc-prospects";
import { pocTargets } from "./poc-targets";
import { pocRoles, pocRole, pocPositionGuides } from "./poc-roles";
import type { PocSlotId } from "./poc-roles";
import { pocStudies, pocStudy } from "./poc-studies";
import type { PocStudyId } from "./poc-studies";
import type { PocConfig, PocCriterion, PocInput } from "./poc";
import { PocDataImport, PocObservationCard } from "./PocDataImport";
import { PocDecision } from "./PocDecision";
import { applyPocProposal, pocFilledCount } from "./poc-proposal";
import {
  parseObservationStore,
  applyObservations,
  attachMissingObservations,
} from "./poc-data-import";
import type { ObservationPreview } from "./poc-data-import";

const draftKey = (key: string, slotId: PocSlotId) =>
  slotId === "st" ? key : `${key}:slot:${slotId}`;
const configKey = (key: string, c: PocConfig) =>
  c.studyId ? `${key}:study:${c.studyId}` : draftKey(key, pocRole(c).id);
export function PocWorkspace({ storageKey }: { storageKey: string }) {
  const clubId = "inter";
  return (
    <section className="poc-workspace">
      <div className="panel poc-intro">
        <ClipboardCheck size={26} />
        <div>
          <span className="eyebrow">PROVA DE CONCEITO · 5 A 10 JOGADORES</span>
          <h2>Uma recomendação que dá para explicar.</h2>
          <p>
            Escolha um dos grupos do Internacional e veja quem o app recomenda
            para a vaga: manter o titular, usar o banco ou contratar.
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
  const baseKey = `mercado-em-campo:poc:v1:${storageKey}`;
  const observationsKey = baseKey + ":observations:v1";
  function withSavedObservations(c: PocConfig) {
    try {
      return attachMissingObservations(
        c,
        parseObservationStore(localStorage.getItem(observationsKey)),
      );
    } catch {
      return c;
    }
  }
  const [config, setConfig] = useState(() => {
    try {
      const preferred = localStorage.getItem(baseKey + ":active-slot");
      const activeStudy = pocStudies.find(
        (s) => s.id === localStorage.getItem(baseKey + ":active-study"),
      );
      if (activeStudy) {
        const rawStudy = localStorage.getItem(
          `${baseKey}:study:${activeStudy.id}`,
        );
        if (rawStudy) {
          const parsed = parsePoc(JSON.parse(rawStudy));
          if (parsed.studyId === activeStudy.id)
            return withSavedObservations(parsed);
        }
        return withSavedObservations(initialPocStudy(activeStudy.id));
      }
      const slotId = pocRoles.find((r) => r.id === preferred)?.id ?? "st";
      const key = draftKey(baseKey, slotId);
      const raw = localStorage.getItem(key);
      if (raw) {
        const c = parsePoc(JSON.parse(raw));
        if (c.clubId === clubId && pocRole(c).id === slotId)
          return withSavedObservations(c);
      }
      return withSavedObservations(initialPoc(clubId, slotId));
    } catch {
      /* invalid drafts are not applied */
    }
    return withSavedObservations(initialPoc(clubId));
  });
  const role = pocRole(config);
  const key = configKey(baseKey, config);
  const study = pocStudy(config);
  const guide = pocPositionGuides[role.position];
  const [, setSaved] = useState(true);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionFocus, setDecisionFocus] = useState(0);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(parsePoc(config)));
      localStorage.setItem(baseKey + ":active-slot", role.id);
      if (config.studyId)
        localStorage.setItem(baseKey + ":active-study", config.studyId);
      else localStorage.removeItem(baseKey + ":active-study");
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }, [config, key]);
  const base = pocBase(config);
  const currentId = base.lineup[role.id];
  const currentPlayer = pocPlayers.find((p) => p.id === currentId)!;
  const candidates = pocCandidates(config);
  const prospects = pocProspects.filter((p) =>
    study
      ? config.selected.includes(p.player.id)
      : p.player.position === role.position &&
        !pocTargets.some((t) => t.player.id === p.player.id),
  );
  const selected = pocPlayers.filter((p) => config.selected.includes(p.id));
  const problems = pocProblems(config);
  function update(next: PocConfig) {
    setConfig(next);
  }
  function changeRole(slotId: PocSlotId) {
    let next = initialPoc(clubId, slotId);
    try {
      const raw = localStorage.getItem(draftKey(baseKey, slotId));
      if (raw) {
        const parsed = parsePoc(JSON.parse(raw));
        if (parsed.clubId === clubId && pocRole(parsed).id === slotId)
          next = parsed;
      }
    } catch {
      /* A malformed saved draft does not replace the selected study. */
    }
    update(withSavedObservations(next));
  }
  function loadExample() {
    if (
      pocFilledCount(config) > 0 &&
      !window.confirm(
        "Substituir as notas e custos atuais deste grupo pela análise de exemplo?",
      )
    )
      return;
    update(applyPocProposal(config));
    setDecisionOpen(true);
    setDecisionFocus((n) => n + 1);
    setAnnounce("Análise de exemplo carregada. Recomendação atualizada.");
  }
  function changeStudy(studyId: PocStudyId) {
    let next = initialPocStudy(studyId);
    try {
      const raw = localStorage.getItem(configKey(baseKey, next));
      if (raw) {
        const parsed = parsePoc(JSON.parse(raw));
        if (parsed.studyId === studyId) next = parsed;
      }
    } catch {
      /* Keep a new study if its saved draft is invalid. */
    }
    update(withSavedObservations(next));
    setDecisionOpen(false);
    setAnnounce("");
  }
  function importStats(
    rows: ObservationPreview[],
    lines: number[],
    overwrite: boolean,
  ) {
    const store = parseObservationStore(localStorage.getItem(observationsKey));
    const applied = applyObservations(config, store, rows, lines, overwrite);
    localStorage.setItem(
      observationsKey,
      JSON.stringify({ schemaVersion: 1, players: applied.store }),
    );
    update(applied.config);
    return applied.count;
  }
  function reuseStats(overwrite: boolean) {
    const store = parseObservationStore(localStorage.getItem(observationsKey));
    const ids = config.selected.filter(
      (id) =>
        store[id] &&
        JSON.stringify(config.inputs[id].observation) !==
          JSON.stringify(store[id]),
    );
    if (!ids.length)
      throw Error("Não há estatísticas novas na base salva para este grupo.");
    if (!overwrite && ids.some((id) => config.inputs[id].observation))
      throw Error(
        "Autorize substituir estatísticas existentes antes de atualizar o grupo.",
      );
    const inputs = { ...config.inputs };
    for (const id of ids)
      inputs[id] = { ...inputs[id], observation: structuredClone(store[id]) };
    update({ ...config, inputs });
    return ids.length;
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
        [id]: {
          ...config.inputs[id],
          [field]: parsed,
          ...(field === "fee" ? { feeBasis: undefined } : {}),
        },
      },
    });
  }
  function changeAvailability(
    id: string,
    field: keyof PocAvailability,
    value: string,
  ) {
    const current = availabilityFor(config.inputs[id].availability, id);
    update({
      ...config,
      inputs: {
        ...config.inputs,
        [id]: {
          ...config.inputs[id],
          availability: {
            ...current,
            [field]: field === "checkedOn" ? value || null : value,
            ...(field === "status"
              ? { checkedOn: todayInBrazil(), note: "" }
              : {}),
          },
        },
      },
    });
  }
  return (
    <>
      <section className="panel poc-study-picker">
        <span className="eyebrow">
          TRÊS GRUPOS DA EQUIPE · CINCO NOMES POR COMPARAÇÃO
        </span>
        <h2>Ataque, meio e sucessão na zaga.</h2>
        <p>Cada grupo compara cinco jogadores para uma vaga.</p>
        <div className="poc-study-options">
          {pocStudies.map((s) => (
            <button
              key={s.id}
              className={`button ${config.studyId === s.id ? "primary" : "secondary"}`}
              aria-pressed={config.studyId === s.id}
              onClick={() => changeStudy(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
        {study && (
          <>
            <p>
              <strong>{study.intent}</strong>
            </p>
            <button
              className="button secondary"
              onClick={() => changeRole("st")}
            >
              Abrir estudos anteriores
            </button>
          </>
        )}
      </section>
      <p className="visually-hidden" role="status" aria-live="polite">
        {announce}
      </p>
      <PocDecision
        config={config}
        problems={problems}
        open={decisionOpen}
        focusToken={decisionFocus}
        onToggle={() => setDecisionOpen((o) => !o)}
        onLoadExample={loadExample}
      />
      <PocDataImport
        key={key}
        config={config}
        onApply={importStats}
        onReuse={reuseStats}
      />
      <section className="panel poc-prepare">
        <span className="eyebrow">1 · PREPARAR O ESTUDO</span>
        <h2>Defina o contexto e os critérios.</h2>
        <div className="poc-form-grid">
          {!study && (
            <label>
              Posição em análise
              <select
                aria-label="Posição do estudo piloto"
                value={role.id}
                onChange={(e) => changeRole(e.target.value as PocSlotId)}
              >
                {pocRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          )}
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
          Titular da vaga: {currentPlayer.name} ({currentPlayer.country}). A
          escalação já tem {pocForeignCount(base)} estrangeiros.
        </p>
        <div
          className="poc-position-guide"
          aria-label="Orientações para avaliar a posição"
        >
          <h3>{role.label}: o que observar</h3>
          <p>{guide.focus}</p>
          <p>
            <strong>Indicadores a investigar:</strong> {guide.metrics}
          </p>
          <p>{guide.context}</p>
        </div>
        <div className="poc-weight-grid">
          {(Object.entries(pocSportCriteria) as [PocCriterion, string][]).map(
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
                  {(
                    pocSportWeights(config)[
                      k as keyof typeof pocSportCriteria
                    ] * 100
                  ).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
                  % efetivos
                </small>
              </label>
            ),
          )}
        </div>
        <details className="poc-rubrics">
          <summary>Régua de avaliação e fórmula</summary>
          {Object.entries(pocRubrics).map(([k, text]) => (
            <p key={k}>
              <strong>{pocCriteria[k as PocCriterion]}:</strong> {text}
            </p>
          ))}
          <p>
            <strong>Orçamento como filtro:</strong> taxa + despesas compõem o
            desembolso inicial e precisam caber no orçamento. Sem orçamento, só
            um desembolso zero passa nesse filtro. Custo não recebe nota, peso
            ou bônus. País, estrangeiros e disponibilidade continuam impedindo a
            recomendação quando houver restrição.
          </p>
          <p>
            <strong>Nota final:</strong> soma de nota × peso, dividida pela soma
            dos três pesos esportivos. Dados necessários ausentes deixam a
            análise pendente. Critérios separam função, qualidade e projeto para
            reduzir repetição do mesmo julgamento. Empates no topo são mostrados
            como empates.
          </p>
        </details>
      </section>
      <section className="panel poc-scouting">
        <span className="eyebrow">
          {study
            ? "ALVOS DA EQUIPE · FONTES E PENDÊNCIAS"
            : "ALTERNATIVAS DA SÉRIE B"}
        </span>
        <h2>
          {study
            ? "Conferir condições para a comparação."
            : "Prospectar com o orçamento de R$ 15 milhões."}
        </h2>
        <p>
          {prospects.length
            ? `${prospects.map((p) => p.player.name).join(" e ")} entram como candidatos a investigar para o planejamento de 2027.`
            : "Esta posição ainda não tem prospectos da Série B com ficha pesquisada. O grupo abaixo usa jogadores do catálogo do app para preparar a análise."}{" "}
        </p>
        {!study && (
          <button
            className="button secondary"
            onClick={() =>
              update({
                ...config,
                budget: 15,
                selected: pocInitialGroup(config),
              })
            }
          >
            {prospects.length
              ? "Usar grupo de cinco com Série B"
              : "Usar grupo inicial de cinco"}
          </button>
        )}
        <div className="poc-prospect-grid">
          {prospects.map((prospect) => (
            <article key={prospect.player.id}>
              <h3>
                {prospect.player.name} · {prospect.player.club}
              </h3>
              <strong>
                {prospect.performance ?? `${prospect.goals} gols`} ·{" "}
                {prospect.competition}
              </strong>
              {prospect.statsPublishedOn && (
                <p>
                  Dado noticiado em{" "}
                  {prospect.statsPublishedOn.split("-").reverse().join("/")}.
                </p>
              )}
              {prospect.statsSource && (
                <a href={prospect.statsSource} target="_blank" rel="noreferrer">
                  Desempenho publicado
                  <ExternalLink size={12} />
                </a>
              )}
              <p>{prospect.contract}</p>
              <a
                href={prospect.contractSource}
                target="_blank"
                rel="noreferrer"
              >
                Situação contratual
                <ExternalLink size={12} />
              </a>
              <p>{prospect.financial}</p>
              {prospect.financialSource && (
                <a
                  href={prospect.financialSource}
                  target="_blank"
                  rel="noreferrer"
                >
                  Fonte financeira ou vínculo
                  <ExternalLink size={12} />
                </a>
              )}
              {prospect.additionalSources?.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                  {s.label} · {s.publishedOn.split("-").reverse().join("/")}
                  <ExternalLink size={12} />
                </a>
              ))}
              {prospect.userFeeEurMillions !== undefined && (
                <div className="poc-currency-hypothesis">
                  <label>
                    Câmbio EUR/BRL do estudo · hipótese explícita
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      max="1000"
                      aria-label="Câmbio EUR BRL do estudo"
                      value={config.eurBrl ?? ""}
                      onChange={(e) =>
                        update({
                          ...config,
                          eurBrl:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <button
                    className="button secondary"
                    disabled={
                      !config.eurBrl ||
                      config.eurBrl <= 0 ||
                      config.eurBrl > 1000
                    }
                    onClick={() =>
                      update(applyPocUserFee(config, prospect.player.id))
                    }
                  >
                    Aplicar hipótese de € 5,6 mi de Alex Arce
                  </button>
                </div>
              )}
              {prospect.historicalFeeBrlMillions !== null && (
                <>
                  <button
                    className="button secondary"
                    disabled={!config.selected.includes(prospect.player.id)}
                    onClick={() => {
                      const id = prospect.player.id;
                      update({
                        ...config,
                        inputs: {
                          ...config.inputs,
                          [id]: {
                            ...config.inputs[id],
                            fee: prospect.historicalFeeBrlMillions,
                          },
                        },
                      });
                    }}
                  >
                    Usar R$ 11,6 mi como hipótese de taxa
                  </button>
                </>
              )}
            </article>
          ))}
        </div>
      </section>
      <section className="panel poc-data" id="poc-etapa-2">
        <span className="eyebrow">2 · ANALISAR O GRUPO</span>
        <h2>
          {config.selected.length} de {candidates.length} jogadores compatíveis
          selecionados.
        </h2>
        <p>
          {study
            ? study.intent
            : "O titular fica no grupo para permitir a decisão de manter. Escolha de cinco a dez jogadores."}{" "}
          Dê notas de 0 a 10 e informe taxa e despesas de quem vem de fora.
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
              {candidates.map((p) => {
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
                        disabled={
                          !!study ||
                          p.id === currentId ||
                          (!checked && config.selected.length >= 10)
                        }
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
                        {p.id === currentId
                          ? study?.referenceOnly
                            ? " · titular de referência"
                            : " · titular"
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
            <details key={p.id}>
              <summary>Argumentos e evidências · {p.name}</summary>
              {config.inputs[p.id].observation && (
                <PocObservationCard
                  observation={config.inputs[p.id].observation!}
                />
              )}
              {!base.squadIds.includes(p.id) && (
                <div className="poc-availability">
                  <strong>Disponibilidade para contratação</strong>
                  <label>
                    Situação no estudo
                    <select
                      aria-label={`Disponibilidade de ${p.name} no estudo`}
                      value={
                        availabilityFor(config.inputs[p.id].availability, p.id)
                          .status
                      }
                      onChange={(e) =>
                        changeAvailability(p.id, "status", e.target.value)
                      }
                    >
                      {Object.entries(availabilityLabels).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Data da análise
                    <input
                      aria-label={`Data da disponibilidade de ${p.name}`}
                      type="date"
                      max={todayInBrazil()}
                      value={
                        availabilityFor(config.inputs[p.id].availability, p.id)
                          .checkedOn ?? ""
                      }
                      onChange={(e) =>
                        changeAvailability(p.id, "checkedOn", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Fonte da situação
                    <input
                      aria-label={`Fonte da disponibilidade de ${p.name}`}
                      type="url"
                      maxLength={2000}
                      value={
                        availabilityFor(config.inputs[p.id].availability, p.id)
                          .source
                      }
                      onChange={(e) =>
                        changeAvailability(p.id, "source", e.target.value)
                      }
                    />
                  </label>
                  <label>
                    Motivo ou hipótese
                    <textarea
                      aria-label={`Motivo da disponibilidade de ${p.name}`}
                      rows={3}
                      maxLength={2000}
                      value={
                        availabilityFor(config.inputs[p.id].availability, p.id)
                          .note
                      }
                      onChange={(e) =>
                        changeAvailability(p.id, "note", e.target.value)
                      }
                    />
                  </label>
                  {availabilityFor(config.inputs[p.id].availability, p.id)
                    .source &&
                    safeSource(
                      availabilityFor(config.inputs[p.id].availability, p.id)
                        .source,
                    ) && (
                      <a
                        href={
                          availabilityFor(
                            config.inputs[p.id].availability,
                            p.id,
                          ).source
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        Consultar fonte da situação
                        <ExternalLink size={12} />
                      </a>
                    )}
                  {availabilityDecision(
                    availabilityFor(config.inputs[p.id].availability, p.id),
                    false,
                  ).blocked && (
                    <p className="poc-disagreement">
                      {
                        availabilityDecision(
                          availabilityFor(
                            config.inputs[p.id].availability,
                            p.id,
                          ),
                          false,
                        ).reason
                      }
                    </p>
                  )}
                </div>
              )}
              <label>
                Argumentos da avaliação
                <textarea
                  aria-label={`Argumentos de ${p.name} no estudo`}
                  value={config.inputs[p.id].note}
                  maxLength={2000}
                  rows={3}
                  onChange={(e) => changeInput(p.id, "note", e.target.value)}
                  placeholder="Por que essas notas?"
                />
              </label>
              <label>
                Link da evidência <span>opcional</span>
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
            <summary>{problems.length} itens faltando para recomendar</summary>
            <ul>
              {problems.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  );
}
