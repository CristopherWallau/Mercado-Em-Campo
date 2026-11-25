import { players, clubs } from "./data.ts";
import { initialState, eligibility, foreignCount } from "./domain.ts";
import { planKey } from "./recommendation.ts";
import type { AppState } from "./domain.ts";
import { todayInBrazil } from "./valuation.ts";
import {
  initialAvailability,
  parseAvailability,
  availabilityDecision,
} from "./poc-availability.ts";
import type { PocAvailability } from "./poc-availability.ts";
import { pocProspects } from "./poc-prospects.ts";
import type { PocCandidate, PocProspect } from "./poc-prospects.ts";
import { compatible, getSlots } from "./formations.ts";
import { pocRoles, pocRole, pocPositionGuides } from "./poc-roles.ts";
import type { PocSlotId } from "./poc-roles.ts";
import { pocStudies, pocStudy } from "./poc-studies.ts";
import { pocTargets } from "./poc-targets.ts";
import type { PocStudyId } from "./poc-studies.ts";
import { parseObservation, derivedObservation } from "./poc-observations.ts";
import type { PocObservation } from "./poc-observations.ts";

export const POC_METHOD = "recomendacao-esportiva-v5";
export const POC_MAX_PLAYERS = 10;
export const pocPlayers: PocCandidate[] = [
  ...players.filter((p) => p.real),
  ...pocProspects
    .map((p) => p.player)
    .filter((p) => !players.some((x) => x.id === p.id)),
];
export const pocCriteria = {
  tactical: "Encaixe na função",
  quality: "Avaliação esportiva",
  affordability: "Custo no orçamento",
  project: "Adequação ao projeto",
};
export const pocSportCriteria = {
  tactical: pocCriteria.tactical,
  quality: pocCriteria.quality,
  project: pocCriteria.project,
};
export type PocSportCriterion = keyof typeof pocSportCriteria;
export const pocSportWeights = (c: Pick<PocConfig, "weights">) => {
  const sum = Object.keys(pocSportCriteria).reduce(
    (s, k) => s + c.weights[k as PocSportCriterion],
    0,
  );
  return Object.fromEntries(
    Object.keys(pocSportCriteria).map((k) => [
      k,
      sum ? c.weights[k as PocSportCriterion] / sum : 0,
    ]),
  ) as Record<PocSportCriterion, number>;
};
export type PocCriterion = keyof typeof pocCriteria;
export type PocInput = {
  observation?: PocObservation;
  feeBasis?: {
    amountEurMillions: number;
    eurBrl: number;
    kind: "user-hypothesis";
  };
  availability?: PocAvailability;
  tactical: number | null;
  quality: number | null;
  project: number | null;
  fee: number | null;
  extras: number | null;
  note: string;
  source: string;
};
export type PocConfig = {
  studyId?: PocStudyId;
  eurBrl?: number | null;
  slotId?: PocSlotId;
  clubId: string;
  analyst: string;
  budget: number;
  foreignLimit: number;
  weights: Record<PocCriterion, number>;
  selected: string[];
  inputs: Record<string, PocInput>;
};
export const pocRubrics = {
  tactical:
    "0–2: incompatível com a função; 3–4: exige mudanças importantes; 5–6: atende parcialmente; 7–8: atende ao papel definido; 9–10: encaixe muito forte com evidências. Avalie a função, não os gols.",
  quality:
    "0–2: desempenho muito abaixo do nível exigido; 3–4: abaixo; 5–6: próximo; 7–8: acima; 9–10: muito acima. Compare o mesmo período e competição quando usar estatísticas. Explique minutos, posição e contexto.",
  project:
    "0–2: não atende ao horizonte imediato; 3–4: adaptação ou disponibilidade incertas; 5–6: atende parcialmente; 7–8: atende bem; 9–10: atende muito bem com evidências. Não repita a nota de qualidade nem atribua potencial apenas pela idade.",
};
export const emptyPocInput = (): PocInput => ({
  tactical: null,
  quality: null,
  project: null,
  fee: null,
  extras: null,
  note: "",
  source: "",
});
export function pocFind(id: string): PocCandidate {
  const p = pocPlayers.find((p) => p.id === id);
  if (!p) throw Error("Jogador não encontrado no estudo.");
  return p;
}
export function pocBase(c: Pick<PocConfig, "clubId" | "slotId" | "studyId">) {
  const base = initialState(c.clubId);
  if (c.clubId === "inter") {
    base.squadIds = [
      ...new Set([
        ...base.squadIds,
        ...pocProspects.filter((p) => p.ownedByInter).map((p) => p.player.id),
      ]),
    ];
  }
  const study = pocStudy(c);
  if (study) {
    base.lineup[study.slotId] = study.targetId;
    // The team's scenario explicitly treats Bruno Henrique as a bench option.
    if (study.id === "midfield") {
      for (const slot of Object.keys(base.lineup))
        if (
          slot !== study.slotId &&
          base.lineup[slot] === "inter-bruno-henrique"
        )
          base.lineup[slot] = "inter-calebe";
    }
  }
  return base;
}
export const pocForeignCount = (state: AppState) =>
  foreignCount(state, pocFind);
export function pocCandidates(
  c: Pick<PocConfig, "clubId" | "slotId" | "studyId">,
) {
  const study = pocStudy(c);
  if (study) return study.candidateIds.map(pocFind);
  const base = pocBase(c);
  const role = pocRole(c);
  const slot = getSlots("4-3-3").find((s) => s.id === role.id)!;
  return pocPlayers.filter(
    (p) =>
      (p.id === base.lineup[role.id] ||
        !pocTargets.some((t) => t.player.id === p.id)) &&
      compatible(p, slot) &&
      (p.id === base.lineup[role.id] ||
        !Object.values(base.lineup).includes(p.id)),
  );
}
export function pocInitialGroup(
  c: Pick<PocConfig, "clubId" | "slotId" | "studyId">,
) {
  const study = pocStudy(c);
  if (study) return [...study.candidateIds];
  const base = pocBase(c);
  const current = base.lineup[pocRole(c).id]!;
  const candidates = pocCandidates(c);
  const preferred =
    pocRole(c).id === "st"
      ? [
          current,
          "inter-sanabria",
          "gremio-braithwaite",
          "crb-mikael",
          "sport-perotti",
        ]
      : [
          current,
          ...pocProspects
            .filter((p) => p.player.position === pocRole(c).position)
            .map((p) => p.player.id),
          ...candidates
            .filter((p) => base.squadIds.includes(p.id))
            .map((p) => p.id),
          ...candidates.map((p) => p.id),
        ];
  return [...new Set(preferred)]
    .filter((id) => candidates.some((p) => p.id === id))
    .slice(0, 5);
}
export const pocMethod = (_c: Pick<PocConfig, "slotId" | "studyId">) =>
  POC_METHOD;
export function initialPoc(
  clubId = "inter",
  slotId: PocSlotId = "st",
): PocConfig {
  const base = initialState(clubId);
  return {
    slotId,
    clubId,
    analyst: "",
    budget: 15,
    foreignLimit: base.foreignLimit,
    weights: { tactical: 40, quality: 30, affordability: 0, project: 10 },
    selected: pocInitialGroup({ clubId, slotId }),
    inputs: Object.fromEntries(
      pocPlayers.map((p) => [
        p.id,
        { ...emptyPocInput(), availability: initialAvailability(p.id) },
      ]),
    ),
  };
}
export function initialPocStudy(studyId: PocStudyId): PocConfig {
  const study = pocStudies.find((s) => s.id === studyId)!;
  const c = { ...initialPoc("inter", study.slotId), studyId, eurBrl: null };
  c.selected = [...study.candidateIds];
  return c;
}
const bounded = (n: unknown, max: number) =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max;
const text = (s: unknown, max: number) =>
  typeof s === "string" && s.length <= max;
const url = (s: string) => {
  if (!s) return true;
  try {
    return ["http:", "https:"].includes(new URL(s).protocol);
  } catch {
    return false;
  }
};
export function parsePoc(input: unknown): PocConfig {
  if (!input || typeof input !== "object") throw Error("Estudo inválido.");
  const c = input as PocConfig;
  if (
    !clubs.some((x) => x.id === c.clubId && x.id !== "demo") ||
    (c.studyId !== undefined &&
      (!pocStudies.some((s) => s.id === c.studyId) ||
        c.clubId !== "inter" ||
        pocStudy(c)!.slotId !== c.slotId)) ||
    (c.eurBrl !== undefined &&
      c.eurBrl !== null &&
      (!bounded(c.eurBrl, 1000) || c.eurBrl === 0)) ||
    (c.slotId !== undefined && !pocRoles.some((r) => r.id === c.slotId)) ||
    !text(c.analyst, 100) ||
    !bounded(c.budget, 10000) ||
    !bounded(c.foreignLimit, 11) ||
    !Number.isInteger(c.foreignLimit) ||
    !c.weights ||
    Object.keys(c.weights).length !== 4 ||
    !Object.keys(pocCriteria).every((k) =>
      bounded(c.weights[k as PocCriterion], 100),
    ) ||
    !Array.isArray(c.selected) ||
    c.selected.length < 1 ||
    c.selected.length > POC_MAX_PLAYERS ||
    new Set(c.selected).size !== c.selected.length ||
    !c.selected.every((id) => pocCandidates(c).some((p) => p.id === id)) ||
    (pocStudy(c)
      ? c.selected.length !== 5
      : !c.selected.includes(pocBase(c).lineup[pocRole(c).id]!)) ||
    !c.inputs ||
    typeof c.inputs !== "object"
  )
    throw Error("Confira os parâmetros do estudo.");
  const inputs: Record<string, PocInput> = {};
  for (const p of pocPlayers) {
    const i =
      c.inputs[p.id] ??
      (p.position !== "CA" || pocProspects.some((x) => x.player.id === p.id)
        ? emptyPocInput()
        : undefined);
    if (
      !i ||
      !["tactical", "quality", "project"].every(
        (k) => i[k as "tactical"] === null || bounded(i[k as "tactical"], 10),
      ) ||
      ![i.fee, i.extras].every((n) => n === null || bounded(n, 10000)) ||
      !text(i.note, 2000) ||
      !text(i.source, 2000) ||
      !url(i.source)
    )
      throw Error(`Dados inválidos de ${p.name}.`);
    if (
      i.feeBasis &&
      (i.feeBasis.kind !== "user-hypothesis" ||
        !bounded(i.feeBasis.amountEurMillions, 10000) ||
        !bounded(i.feeBasis.eurBrl, 1000) ||
        i.feeBasis.eurBrl <= 0 ||
        i.fee !==
          Number((i.feeBasis.amountEurMillions * i.feeBasis.eurBrl).toFixed(8)))
    )
      throw Error(`Confira a conversão da taxa de ${p.name}.`);
    inputs[p.id] = {
      ...(i.observation !== undefined
        ? { observation: parseObservation(i.observation) }
        : {}),
      ...(i.feeBasis ? { feeBasis: { ...i.feeBasis } } : {}),
      availability: parseAvailability(i.availability, p.id),
      tactical: i.tactical,
      quality: i.quality,
      project: i.project,
      fee: i.fee,
      extras: i.extras,
      note: i.note,
      source: i.source,
    };
  }
  return {
    ...(c.studyId ? { studyId: c.studyId } : {}),
    ...(c.eurBrl !== undefined ? { eurBrl: c.eurBrl } : {}),
    slotId: c.slotId ?? "st",
    clubId: c.clubId,
    analyst: c.analyst.trim(),
    budget: c.budget,
    foreignLimit: c.foreignLimit,
    weights: { ...c.weights, affordability: 0 },
    selected: [...c.selected],
    inputs,
  };
}
export function pocState(c: PocConfig): AppState {
  const state = pocBase(c);
  state.budget = c.budget;
  state.foreignLimit = c.foreignLimit;
  for (const id of c.selected) {
    const input = c.inputs[id];
    state.recommendation.plans[planKey(state, id)] = {
      transferFee: input.fee,
      upfrontExtras: input.extras,
      monthlyWageThousands: null,
      rightsPct: 100,
      source: "",
      note: "Hipótese de desembolso do estudo. Não é preço pedido nem cotação de mercado.",
      updatedAt: new Date().toISOString(),
    };
  }
  return state;
}
export function applyPocUserFee(c: PocConfig, playerId: string): PocConfig {
  const prospect = pocProspects.find((p) => p.player.id === playerId);
  const amount = prospect?.userFeeEurMillions;
  if (
    amount === undefined ||
    !c.eurBrl ||
    c.eurBrl <= 0 ||
    !Number.isFinite(c.eurBrl)
  )
    throw Error(
      "Informe um câmbio positivo para converter a hipótese da equipe.",
    );
  return {
    ...c,
    inputs: {
      ...c.inputs,
      [playerId]: {
        ...c.inputs[playerId],
        fee: Number((amount * c.eurBrl).toFixed(8)),
        feeBasis: {
          amountEurMillions: amount,
          eurBrl: c.eurBrl,
          kind: "user-hypothesis",
        },
      },
    },
  };
}
export type PocRow = {
  availability?: PocAvailability;
  availabilityLabel?: string;
  id: string;
  name: string;
  country: string;
  club: string;
  current: boolean;
  owned: boolean;
  cost: number | null;
  score: number | null;
  parts: Record<PocCriterion, number | null>;
  reasons: string[];
  pending: string[];
};
export function rankPoc(
  c: PocConfig,
  on = todayInBrazil(),
): {
  rows: PocRow[];
  topIds: string[];
  state: AppState;
} {
  const state = pocState(c);
  const weights = pocSportWeights(c);
  const sum = Object.keys(pocSportCriteria).reduce(
    (s, k) => s + c.weights[k as PocSportCriterion],
    0,
  );
  const rows = c.selected
    .map((id) => {
      const p = pocPlayers.find((p) => p.id === id)!;
      const input = c.inputs[id];
      const owned = state.squadIds.includes(id);
      const availability = parseAvailability(input.availability, id);
      const decision = availabilityDecision(availability, owned, on);
      const pending: string[] = [...decision.pending];
      const excludedByAvailability =
        !owned && decision.blocked && decision.pending.length === 0;
      const cost = owned
        ? 0
        : input.fee === null || input.extras === null
          ? null
          : Number((input.fee + input.extras).toFixed(8));
      if (!excludedByAvailability && cost === null)
        pending.push("Taxa e despesas da hipótese pendentes");
      if (!excludedByAvailability && !input.note.trim())
        pending.push("Argumentos da avaliação pendentes");
      const parts = {
        tactical: input.tactical,
        quality: input.quality,
        project: input.project,
        affordability: null,
      };
      for (const key of Object.keys(pocSportCriteria) as PocSportCriterion[])
        if (
          !excludedByAvailability &&
          c.weights[key] > 0 &&
          parts[key] === null
        )
          pending.push(`${pocCriteria[key]} pendente`);
      if (!sum) pending.push("Defina pelo menos um peso positivo");
      // Missing study costs never fall back to the fictional catalog prices.
      const reasons = [
        ...(decision.reason ? [decision.reason] : []),
        ...(pocStudy(c)?.referenceOnly && id === pocStudy(c)!.targetId
          ? ["Titular de referência; não concorre à vaga de reserva"]
          : []),
        ...(id === state.lineup[pocRole(c).id] &&
        pocForeignCount(state) > c.foreignLimit
          ? ["Limite de estrangeiros"]
          : []),
        ...(excludedByAvailability
          ? []
          : cost === null
            ? ["Custo do estudo não informado"]
            : eligibility(
                state,
                pocRole(c).id,
                { ...p, estimatedFee: cost },
                pocFind,
              )),
      ];
      const score =
        pending.length || excludedByAvailability
          ? null
          : (Object.keys(pocSportCriteria) as PocSportCriterion[]).reduce(
              (s, k) => s + (parts[k] ?? 0) * weights[k],
              0,
            );
      return {
        availability,
        availabilityLabel: decision.label,
        id,
        name: p.name,
        country: p.country,
        club: p.club,
        current: id === state.lineup[pocRole(c).id],
        owned,
        cost,
        score,
        parts,
        reasons,
        pending,
      };
    })
    .sort(
      (a, b) =>
        Number(a.reasons.length > 0) - Number(b.reasons.length > 0) ||
        Number(b.score !== null) - Number(a.score !== null) ||
        (b.score ?? 0) - (a.score ?? 0) ||
        Number(b.current) - Number(a.current) ||
        a.id.localeCompare(b.id),
    );
  const best = rows.find((r) => !r.reasons.length && r.score !== null);
  return {
    rows,
    topIds: best
      ? rows
          .filter(
            (r) =>
              !r.reasons.length &&
              r.score !== null &&
              Math.abs(r.score - best.score!) < 1e-8,
          )
          .map((r) => r.id)
      : [],
    state,
  };
}
export function pocProblems(c: PocConfig) {
  try {
    parsePoc(c);
  } catch (error) {
    return [(error as Error).message];
  }
  const problems: string[] = [];
  const base = pocBase(c);
  const current = pocPlayers.find((p) => p.id === base.lineup[pocRole(c).id]);
  if (
    c.foreignLimit <
    pocForeignCount(base) - Number(!!current && current.country !== "BR")
  )
    problems.push(
      "O limite precisa comportar os estrangeiros das outras posições já escaladas.",
    );
  if (c.selected.length < 5)
    problems.push("Selecione entre cinco e dez jogadores.");
  if (!c.analyst.trim())
    problems.push("Identifique quem preparou as avaliações.");
  if (
    !Object.keys(pocSportCriteria).some(
      (k) => c.weights[k as PocSportCriterion] > 0,
    )
  )
    problems.push("Ative pelo menos um critério esportivo.");
  for (const row of rankPoc(c).rows)
    if (row.pending.length)
      problems.push(`${row.name}: ${row.pending.join("; ")}.`);
  for (const id of c.selected)
    for (const key of ["tactical", "quality", "project"] as const)
      if (
        !availabilityDecision(
          parseAvailability(c.inputs[id].availability, id),
          base.squadIds.includes(id),
        ).blocked &&
        c.inputs[id][key] === null &&
        !problems.some((p) =>
          p.startsWith(pocPlayers.find((p) => p.id === id)!.name + ":"),
        )
      )
        problems.push(
          `${pocPlayers.find((p) => p.id === id)!.name}: complete as três notas para comparar os cenários.`,
        );
  return problems;
}
export function pocCases(c: PocConfig) {
  const largerBudget = Math.min(
    10000,
    Math.max(c.studyId ? 40 : 30, c.budget * 2),
  );
  return [
    { id: "base", label: "Cenário inicial", config: c },
    {
      id: "zero",
      label: "Sem orçamento para contratar",
      config: { ...c, budget: 0 },
    },
    {
      id: "budget",
      label: "Mais orçamento",
      config: { ...c, budget: largerBudget },
    },
    {
      id: "foreign",
      label: "Uma vaga extra de estrangeiro",
      config: { ...c, foreignLimit: Math.min(11, c.foreignLimit + 1) },
    },
    {
      id: "tactical",
      label: "Prioridade ao encaixe tático",
      config: {
        ...c,
        weights: { tactical: 60, quality: 20, affordability: 0, project: 10 },
      },
    },
    ...(c.studyId
      ? [
          {
            id: "budget-foreign",
            label: "Mais orçamento e vaga de estrangeiro",
            config: {
              ...c,
              budget: largerBudget,
              foreignLimit: Math.min(11, c.foreignLimit + 1),
            },
          },
        ]
      : []),
  ];
}
export function pocSensitivity(c: PocConfig) {
  const base = rankPoc(c);
  const variants = [];
  for (const key of Object.keys(pocSportCriteria) as PocSportCriterion[])
    if (c.weights[key] > 0)
      for (const factor of [0.8, 1.2]) {
        const altered = {
          ...c,
          weights: { ...c.weights, [key]: c.weights[key] * factor },
        };
        const result = rankPoc(altered);
        variants.push({
          criterion: key,
          factor,
          topIds: result.topIds,
          stable:
            base.topIds.length === result.topIds.length &&
            base.topIds.every((id) => result.topIds.includes(id)),
        });
      }
  return variants;
}
export function pocChecks(c: PocConfig) {
  if (pocProblems(c).length) return [];
  const original = rankPoc(c);
  const zero = rankPoc({ ...c, budget: 0 });
  const larger = rankPoc({ ...c, budget: Math.min(10000, c.budget + 100) });
  const higher = original.rows.every((row) => {
    const key = (Object.keys(pocCriteria) as PocCriterion[]).find(
      (k) =>
        k !== "affordability" &&
        c.weights[k] > 0 &&
        c.inputs[row.id][k as "tactical"] !== null &&
        c.inputs[row.id][k as "tactical"]! < 10,
    );
    if (!key) return true;
    const input = c.inputs[row.id];
    const changed = rankPoc({
      ...c,
      inputs: {
        ...c.inputs,
        [row.id]: {
          ...input,
          [key]: Math.min(10, input[key as "tactical"]! + 1),
        },
      },
    }).rows.find((r) => r.id === row.id)!;
    return (
      row.score === null ||
      (changed.score !== null && changed.score + 1e-10 >= row.score)
    );
  });
  return [
    {
      label: "Indisponibilidade tem precedência sobre a nota",
      pass: original.topIds.every(
        (id) =>
          !availabilityDecision(
            parseAvailability(c.inputs[id].availability, id),
            original.state.squadIds.includes(id),
          ).blocked,
      ),
    },
    {
      label: "Nenhum bloqueado aparece entre os recomendados",
      pass: original.topIds.every(
        (id) => !original.rows.find((r) => r.id === id)!.reasons.length,
      ),
    },
    {
      label: "Orçamento zero só permite desembolso zero",
      pass: zero.topIds.every(
        (id) => zero.rows.find((r) => r.id === id)!.cost === 0,
      ),
    },
    {
      label: "Mais orçamento não bloqueia uma opção antes viável",
      pass: original.rows
        .filter((r) => !r.reasons.length)
        .every((r) => !larger.rows.find((x) => x.id === r.id)!.reasons.length),
    },
    {
      label: "Custo e orçamento não alteram a nota esportiva",
      pass: original.rows.every((r) => {
        const other = larger.rows.find((x) => x.id === r.id)!;
        return r.score === other.score;
      }),
    },
    { label: "Melhorar uma nota não reduz a nota final", pass: higher },
  ];
}
export type PocChoice = { caseId: string; expectedId: string; reason: string };
export type PocRound = {
  statisticalEvidence?: {
    id: string;
    observation: PocObservation;
    derived: ReturnType<typeof derivedObservation>;
  }[];
  scoring?: {
    objective: "best-sporting-score-among-feasible";
    costRole: "feasibility-only";
    criteria: Record<PocSportCriterion, string>;
    normalizedWeights: Record<PocSportCriterion, number>;
  };
  study?: {
    id: string;
    intent: string;
    targetId: string;
    retiring: boolean;
    referenceOnly: boolean;
    candidateIds: string[];
  };
  prospectEvidence?: PocProspect[];
  id: string;
  method: string;
  createdAt: string;
  assessor: string;
  blindDeclared: true;
  config: PocConfig;
  context: {
    formation: "4-3-3";
    slot: PocSlotId;
    role?: {
      label: string;
      position: string;
      focus: string;
      metrics: string;
      context: string;
    };
    foreignCount: number;
    lineup: { id: string; name: string; country: string }[];
  };
  cases: {
    id: string;
    label: string;
    budget: number;
    foreignLimit: number;
    weights: Record<PocCriterion, number>;
    expectedId: string;
    reason: string;
    topIds: string[];
    rows: PocRow[];
    agreement: boolean;
  }[];
  checks: { label: string; pass: boolean }[];
  sensitivity: ReturnType<typeof pocSensitivity>;
};
export function recordPocRound(
  config: PocConfig,
  assessor: string,
  choices: PocChoice[],
  blindDeclared: boolean,
): PocRound {
  const c = parsePoc(config);
  const problems = pocProblems(c);
  if (problems.length) throw Error(problems[0]);
  if (
    !assessor.trim() ||
    assessor.length > 100 ||
    assessor.trim().toLowerCase() === c.analyst.toLowerCase()
  )
    throw Error("Identifique outro integrante para a avaliação independente.");
  if (!blindDeclared)
    throw Error(
      "Declare que as escolhas foram registradas antes de consultar o ranking.",
    );
  const cases = pocCases(c).map((s) => {
    const choice = choices.find((x) => x.caseId === s.id);
    if (
      !choice ||
      !c.selected.includes(choice.expectedId) ||
      (pocStudy(c)?.referenceOnly &&
        choice.expectedId === pocStudy(c)!.targetId) ||
      !choice.reason.trim() ||
      choice.reason.length > 1000
    )
      throw Error(`Registre escolha e justificativa em ${s.label}.`);
    const result = rankPoc(s.config);
    return {
      id: s.id,
      label: s.label,
      budget: s.config.budget,
      foreignLimit: s.config.foreignLimit,
      weights: { ...s.config.weights },
      expectedId: choice.expectedId,
      reason: choice.reason.trim(),
      topIds: result.topIds,
      rows: result.rows,
      agreement: result.topIds.includes(choice.expectedId),
    };
  });
  const base = pocBase(c);
  const study = pocStudy(c);
  return {
    ...(study
      ? { study: { ...study, candidateIds: [...study.candidateIds] } }
      : {}),
    id: crypto.randomUUID(),
    scoring: {
      objective: "best-sporting-score-among-feasible",
      costRole: "feasibility-only",
      criteria: { ...pocSportCriteria },
      normalizedWeights: pocSportWeights(c),
    },
    statisticalEvidence: c.selected
      .filter((id) => c.inputs[id].observation)
      .map((id) => ({
        id,
        observation: structuredClone(c.inputs[id].observation!),
        derived: derivedObservation(c.inputs[id].observation!),
      })),
    prospectEvidence: structuredClone(
      pocProspects.filter((p) => c.selected.includes(p.player.id)),
    ),
    method: pocMethod(c),
    createdAt: new Date().toISOString(),
    assessor: assessor.trim(),
    blindDeclared: true,
    config: structuredClone(c),
    context: {
      formation: "4-3-3",
      slot: pocRole(c).id,
      role: {
        label: pocRole(c).label,
        position: pocRole(c).position,
        ...pocPositionGuides[pocRole(c).position],
      },
      foreignCount: pocForeignCount(base),
      lineup: Object.values(base.lineup)
        .filter((id): id is string => !!id)
        .map((id) => {
          const p = pocFind(id);
          return { id, name: p.name, country: p.country };
        }),
    },
    cases,
    checks: pocChecks(c),
    sensitivity: pocSensitivity(c),
  };
}
export function pocSummary(round: PocRound) {
  return {
    agreement: round.cases.filter((c) => c.agreement).length,
    total: round.cases.length,
    ties: round.cases.filter((c) => c.topIds.length > 1).length,
    stable: round.sensitivity.filter((v) => v.stable).length,
    variations: round.sensitivity.length,
  };
}
export function pocReport(round: PocRound) {
  return {
    schemaVersion: 1,
    method: round.method,
    generatedOn: todayInBrazil(),
    purpose:
      "Prova de conceito de recomendação contextual, com hipóteses de custo e avaliações da equipe. Não é validação de preço ou precisão populacional.",
    rubrics: pocRubrics,
    summary: pocSummary(round),
    limitations: [
      "Pesos escolhidos pela equipe; não foram estimados estatisticamente.",
      "Notas esportivas são julgamentos documentados, não estatísticas automáticas.",
      "Custos externos são hipóteses do estudo, não preços pedidos.",
      "Declaração de avaliação prévia é autorrelatada; exige aplicação independente pela equipe.",
      "Os cenários com o mesmo grupo são relacionados e não são amostras independentes.",
      "Concordância descritiva com especialistas não prova capacidade de prever transferências.",
    ],
    round,
  };
}
