import { players, clubs } from "./data.ts";
import { initialState, eligibility, foreignCount } from "./domain.ts";
import { planKey } from "./recommendation.ts";
import type { AppState } from "./domain.ts";
import { todayInBrazil } from "./valuation.ts";

export const POC_METHOD = "centroavantes-decisao-v1";
export const pocPlayers = players.filter((p) => p.real && p.position === "CA");
export const pocCriteria = {
  tactical: "Encaixe na função",
  quality: "Avaliação esportiva",
  affordability: "Custo no orçamento",
  project: "Adequação ao projeto",
};
export type PocCriterion = keyof typeof pocCriteria;
export type PocInput = {
  tactical: number | null;
  quality: number | null;
  project: number | null;
  fee: number | null;
  extras: number | null;
  note: string;
  source: string;
};
export type PocConfig = {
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
export function initialPoc(clubId = "inter"): PocConfig {
  const base = initialState(clubId);
  const current = base.lineup.st!;
  return {
    clubId,
    analyst: "",
    budget: 15,
    foreignLimit: base.foreignLimit,
    weights: { tactical: 40, quality: 30, affordability: 20, project: 10 },
    selected: [
      ...new Set([
        current,
        "inter-alerrandro",
        "inter-sanabria",
        "gremio-carlos-vinicius",
        "palmeiras-vitor-roque",
        "palmeiras-lopez",
      ]),
    ].slice(0, 5),
    inputs: Object.fromEntries(pocPlayers.map((p) => [p.id, emptyPocInput()])),
  };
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
    c.selected.length > 8 ||
    new Set(c.selected).size !== c.selected.length ||
    !c.selected.every((id) => pocPlayers.some((p) => p.id === id)) ||
    !c.selected.includes(initialState(c.clubId).lineup.st!) ||
    !c.inputs ||
    typeof c.inputs !== "object"
  )
    throw Error("Confira os parâmetros do estudo.");
  const inputs: Record<string, PocInput> = {};
  for (const p of pocPlayers) {
    const i = c.inputs[p.id];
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
    inputs[p.id] = {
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
    clubId: c.clubId,
    analyst: c.analyst.trim(),
    budget: c.budget,
    foreignLimit: c.foreignLimit,
    weights: { ...c.weights },
    selected: [...c.selected],
    inputs,
  };
}
export function pocState(c: PocConfig): AppState {
  const state = initialState(c.clubId);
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
export type PocRow = {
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
export function rankPoc(c: PocConfig): {
  rows: PocRow[];
  topIds: string[];
  state: AppState;
} {
  const state = pocState(c);
  const sum = Object.values(c.weights).reduce((s, n) => s + n, 0);
  const rows = c.selected
    .map((id) => {
      const p = pocPlayers.find((p) => p.id === id)!;
      const input = c.inputs[id];
      const owned = state.squadIds.includes(id);
      const pending: string[] = [];
      const cost = owned
        ? 0
        : input.fee === null || input.extras === null
          ? null
          : Number((input.fee + input.extras).toFixed(8));
      if (cost === null) pending.push("Taxa e despesas da hipótese pendentes");
      if (!input.note.trim()) pending.push("Argumentos da avaliação pendentes");
      const parts = {
        tactical: input.tactical,
        quality: input.quality,
        project: input.project,
        affordability:
          cost === null
            ? null
            : cost === 0
              ? 10
              : c.budget === 0
                ? 0
                : Math.max(0, 10 * (1 - cost / c.budget)),
      };
      for (const key of Object.keys(pocCriteria) as PocCriterion[])
        if (c.weights[key] > 0 && parts[key] === null)
          pending.push(`${pocCriteria[key]} pendente`);
      if (!sum) pending.push("Defina pelo menos um peso positivo");
      // Missing study costs never fall back to the fictional catalog prices.
      const reasons =
        cost === null
          ? ["Custo do estudo não informado"]
          : eligibility(state, "st", p);
      const score = pending.length
        ? null
        : (Object.keys(pocCriteria) as PocCriterion[]).reduce(
            (s, k) => s + ((parts[k] ?? 0) * c.weights[k]) / sum,
            0,
          );
      return {
        id,
        name: p.name,
        country: p.country,
        club: p.club,
        current: id === state.lineup.st,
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
        (a.cost ?? Infinity) - (b.cost ?? Infinity) ||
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
  if (c.foreignLimit < foreignCount(initialState(c.clubId)))
    problems.push(
      "O limite precisa comportar os estrangeiros das outras posições já escaladas.",
    );
  if (c.selected.length < 5)
    problems.push("Selecione entre cinco e oito jogadores.");
  if (!c.analyst.trim())
    problems.push("Identifique quem preparou as avaliações.");
  if (!Object.values(c.weights).some((w) => w > 0))
    problems.push("Ative pelo menos um critério.");
  for (const row of rankPoc(c).rows)
    if (row.pending.length)
      problems.push(`${row.name}: ${row.pending.join("; ")}.`);
  for (const id of c.selected)
    for (const key of ["tactical", "quality", "project"] as const)
      if (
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
      config: { ...c, budget: Math.min(10000, Math.max(30, c.budget * 2)) },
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
        weights: { tactical: 60, quality: 20, affordability: 10, project: 10 },
      },
    },
  ];
}
export function pocSensitivity(c: PocConfig) {
  const base = rankPoc(c);
  const variants = [];
  for (const key of Object.keys(pocCriteria) as PocCriterion[])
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
    return changed.score !== null && changed.score + 1e-10 >= row.score!;
  });
  return [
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
    { label: "Melhorar uma nota não reduz a nota final", pass: higher },
  ];
}
export type PocChoice = { caseId: string; expectedId: string; reason: string };
export type PocRound = {
  id: string;
  method: typeof POC_METHOD;
  createdAt: string;
  assessor: string;
  blindDeclared: true;
  config: PocConfig;
  context: {
    formation: "4-3-3";
    slot: "st";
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
  const base = initialState(c.clubId);
  return {
    id: crypto.randomUUID(),
    method: POC_METHOD,
    createdAt: new Date().toISOString(),
    assessor: assessor.trim(),
    blindDeclared: true,
    config: structuredClone(c),
    context: {
      formation: "4-3-3",
      slot: "st",
      foreignCount: foreignCount(base),
      lineup: Object.values(base.lineup)
        .filter((id): id is string => !!id)
        .map((id) => {
          const p = players.find((p) => p.id === id)!;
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
    method: POC_METHOD,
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
      "Cinco cenários com o mesmo grupo são relacionados e não são cinco amostras independentes.",
      "Concordância descritiva com especialistas não prova capacidade de prever transferências.",
    ],
    round,
  };
}
