import { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Download,
  ExternalLink,
  LockKeyhole,
} from "lucide-react";
import { safeSource } from "./domain";
import { money } from "./ui";
import {
  initialPoc,
  initialPocStudy,
  pocBase,
  pocForeignCount,
  applyPocUserFee,
  pocMethod,
  pocCandidates,
  pocInitialGroup,
  parsePoc,
  pocPlayers,
  pocCriteria,
  pocSportCriteria,
  pocSportWeights,
  pocRubrics,
  pocProblems,
  pocCases,
  recordPocRound,
  pocSummary,
  pocReport,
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
import type { PocConfig, PocCriterion, PocInput, PocRound } from "./poc";
import { PocDataImport, PocObservationCard } from "./PocDataImport";
import { PocDecision } from "./PocDecision";
import { applyPocProposal, pocFilledCount } from "./poc-proposal";
import {
  parseObservationStore,
  applyObservations,
  attachMissingObservations,
} from "./poc-data-import";
import type { ObservationPreview } from "./poc-data-import";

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
function archivedReport(key: string): unknown | null {
  try {
    const raw = localStorage.getItem(key + ":last-report");
    if (!raw || raw.length > 1_000_000) return null;
    const value = JSON.parse(raw);
    return value &&
      typeof value.method === "string" &&
      value.round &&
      Array.isArray(value.round.cases)
      ? value
      : null;
  } catch {
    return null;
  }
}
function saveReport(key: string, report: ReturnType<typeof pocReport>) {
  const previous = archivedReport(key) as ReturnType<typeof pocReport> | null;
  if (previous && previous.method !== report.method)
    localStorage.setItem(
      `${key}:method-report:${previous.method}:last-report`,
      JSON.stringify(previous),
    );
  localStorage.setItem(key + ":last-report", JSON.stringify(report));
}
function previousMethodReports(key: string) {
  const reports: { method: string; value: unknown }[] = [];
  try {
    const prefix = key + ":method-report:";
    for (let i = 0; i < localStorage.length; i++) {
      const storedKey = localStorage.key(i)!;
      if (!storedKey.startsWith(prefix) || !storedKey.endsWith(":last-report"))
        continue;
      const reportKey = storedKey.slice(0, -":last-report".length);
      const value = archivedReport(reportKey);
      if (value)
        reports.push({ method: reportKey.slice(prefix.length), value });
    }
  } catch {
    /* The current round can still be downloaded. */
  }
  return reports;
}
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
            Escolha uma posição no 4–3–3, para resultado imediato. Compare
            manter o titular, aproveitar o banco ou contratar. As escolhas da
            equipe serão registradas antes de revelar o ranking.
          </p>
          <p>
            <strong>
              Internacional · análise por posição · resultado imediato
            </strong>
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
  const [assessor, setAssessor] = useState("");
  const [choices, setChoices] = useState<
    Record<string, { expectedId: string; reason: string }>
  >({});
  const [declared, setDeclared] = useState(false);
  const [round, setRound] = useState<PocRound | null>(null);
  const [caseId, setCase] = useState("base");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(true);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [decisionFocus, setDecisionFocus] = useState(0);
  const [announce, setAnnounce] = useState("");
  useEffect(() => {
    if (round) {
      try {
        saveReport(key, pocReport(round));
      } catch {
        /* Export remains available in memory. */
      }
      document
        .getElementById("poc-results")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [round]);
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
  const previousReport = archivedReport(key);
  const selected = pocPlayers.filter((p) => config.selected.includes(p.id));
  const problems = pocProblems(config);
  const cases = pocCases(config);
  const summary = round ? pocSummary(round) : null;
  const result = round?.cases.find((c) => c.id === caseId) ?? round?.cases[0];
  function update(next: PocConfig) {
    if (round)
      try {
        saveReport(key, pocReport(round));
      } catch {
        /* The current export button remains available before editing. */
      }
    setConfig(next);
    setChoices({});
    setDeclared(false);
    setRound(null);
    setError("");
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
        <p>
          Abra um dos grupos para analisar exatamente os jogadores escolhidos.
          Cada grupo tem seu próprio orçamento, avaliações e relatório. Estar na
          lista de pesquisa não confirma viabilidade financeira ou
          disponibilidade.
        </p>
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
        {study && (
          <p>
            Orçamento inicial: R$ 15 milhões. O cenário de mais orçamento parte
            de R$ 40 milhões como hipótese didática; há também um cenário que
            combina esse valor com uma vaga extra de estrangeiro. Nenhum custo
            acima do limite passa como viável no cenário inicial. Custos
            desconhecidos e disponibilidade sem revisão permanecem pendentes.
          </p>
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
      <div className="poc-scope panel">
        <strong>Regra revisada: o melhor avaliado entre os viáveis.</strong>
        <p>
          Orçamento, disponibilidade, posição e limite de estrangeiros são
          filtros. Entre os candidatos que passam, vence a maior nota de
          encaixe, avaliação esportiva e adequação ao projeto. Sobrar dinheiro
          ou já estar no elenco não acrescenta pontos à nota.
        </p>
        <p>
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
        {previousReport !== null && (
          <button
            className="button secondary"
            onClick={() => download(previousReport)}
          >
            <Download size={15} />
            Baixar última rodada salva
          </button>
        )}
        {previousMethodReports(key).map((r) => (
          <button
            key={r.method}
            className="button secondary"
            onClick={() => download(r.value)}
          >
            <Download size={15} />
            Baixar rodada anterior · {r.method}
          </button>
        ))}
      </div>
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
          A escalação de referência tem {pocForeignCount(base)} jogadores
          classificados como estrangeiros na simulação. O titular desta vaga é{" "}
          {currentPlayer.name} ({currentPlayer.country}). O elenco e os países
          usam o recorte cadastrado no app. A formação e a vaga ficam fixas
          durante cada rodada. Cada posição tem um rascunho separado; trocar a
          posição encerra a rodada exibida. Estar no elenco não garante encaixe;
          apenas dispensa desembolso inicial de contratação.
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
          <small>
            Estas são orientações de avaliação. Os indicadores não foram
            coletados automaticamente nem convertidos em notas. Compare período,
            competição e minutos equivalentes; dado ausente continua pendente.
          </small>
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
          <p>
            Os pesos iniciais (40/30/10) são uma escolha inicial do estudo, não
            pesos cientificamente calibrados. Antes de preencher, definam o
            papel esperado para a posição, o período de observação e o nível
            exigido. Dois avaliadores devem usar a mesma régua.
          </p>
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
          Notas e despesas não confirmadas ficam em branco. Desempenho em outra
          divisão e situação contratual não garantem encaixe nem contratação.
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
        {!study && (
          <p>
            Esse botão retoma o orçamento de R$ 15 milhões, troca a seleção e
            inicia outra rodada. Suas avaliações e custos anteriores continuam
            guardados no rascunho.
          </p>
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
              <p>{prospect.uncertainty}</p>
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
                  {config.inputs[prospect.player.id].feeBasis && (
                    <p>
                      Taxa aplicada com EUR/BRL ={" "}
                      {config.inputs[prospect.player.id].feeBasis!.eurBrl}.
                      Alterar o câmbio exige aplicar novamente; a conversão
                      original fica documentada.
                    </p>
                  )}
                  <p>
                    Converte apenas a taxa indicada pela equipe. O câmbio é uma
                    premissa informada por você, não uma cotação automática.
                    Despesas e disponibilidade continuam pendentes.
                  </p>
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
                  <p>
                    Aplica somente a taxa histórica em reais como hipótese. Não
                    preenche despesas, salário, notas ou disponibilidade. Com
                    orçamento atual, confira o saldo após incluir despesas.
                    Salário não entra nesse saldo.
                  </p>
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
          Preencha notas da equipe e argumentos para os selecionados; os custos
          externos são hipóteses, não cotações reais.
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
            <details key={p.id} open>
              <summary>Argumentos e evidências · {p.name}</summary>
              {config.inputs[p.id].observation && (
                <PocObservationCard
                  observation={config.inputs[p.id].observation!}
                />
              )}
              {!base.squadIds.includes(p.id) && (
                <div className="poc-availability">
                  <strong>Disponibilidade para contratação</strong>
                  <p>
                    Uma boa nota não torna o jogador negociável. Negociação
                    noticiada e indisponibilidade suspendem a candidatura neste
                    estudo. A hipótese permite um teste controlado, sem afirmar
                    disponibilidade real. Revise a informação em até 30 dias.
                  </p>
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
                      <option
                        key={p.id}
                        value={p.id}
                        disabled={
                          study?.referenceOnly && p.id === study.targetId
                        }
                      >
                        {p.name}
                        {p.id === currentId
                          ? study?.referenceOnly
                            ? " · referência; não concorre à reserva"
                            : " · manter titular"
                          : ""}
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
                try {
                  saveReport(key, pocReport(next));
                } catch {
                  /* Export remains available in memory. */
                }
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
          {round.method !== pocMethod(config) && (
            <p className="bulk-notice">
              Esta rodada usa {round.method}, uma versão diferente do método
              atual. O resultado original foi preservado. Exporte-o e inicie uma
              nova rodada ao revisar os dados; não trate a revisão como
              validação independente da rodada anterior.
              <button
                className="button secondary"
                onClick={() =>
                  update({
                    ...config,
                    weights: { ...config.weights, affordability: 0 },
                  })
                }
              >
                Iniciar rodada com regra revisada
              </button>
            </p>
          )}
          <span className="eyebrow">4 · RESULTADOS REGISTRADOS</span>
          <h2>Concordância e explicação da decisão.</h2>
          <p>
            Preparação: {round.config.analyst} · avaliação: {round.assessor}.
            Declaração de avaliação prévia registrada. O resultado é descritivo:
            os {round.cases.length} cenários do mesmo grupo não são amostras
            independentes.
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
                  <th>
                    {round.method === pocMethod(config)
                      ? "NOTA ESPORTIVA"
                      : "NOTA · MÉTODO ANTERIOR"}
                  </th>
                  <th>ENCAIXE</th>
                  <th>ESPORTE</th>
                  {round.method !== pocMethod(config) && (
                    <th>CUSTO · MÉTODO ANTERIOR</th>
                  )}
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
                      {r.current && (
                        <small>
                          {study?.referenceOnly
                            ? "Titular de referência; não concorre à reserva"
                            : "Titular atual"}
                        </small>
                      )}
                    </td>
                    <td>
                      {r.score === null &&
                      r.availability &&
                      ["negotiating", "unavailable"].includes(
                        r.availability.status,
                      )
                        ? "Não classificado"
                        : score(r.score)}
                    </td>
                    {(
                      [
                        "tactical",
                        "quality",
                        ...(round.method !== pocMethod(config)
                          ? ["affordability" as const]
                          : []),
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
