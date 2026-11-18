import type { AppState } from "./domain.ts";
import type { Player } from "./data.ts";
import { players, clubs } from "./data.ts";
import { formations, getSlots } from "./formations.ts";
import { todayInBrazil } from "./valuation.ts";

export type ExternalReference = {
  provider: "CIES" | "TransferRoom" | "Outro";
  low: number;
  high: number;
  currency: "BRL" | "EUR" | "USD";
  asOf: string;
  source: string;
  rightsPct: number;
  conditions: string;
  rateToBrl: number | null;
  fxDate: string | null;
  fxSource: string;
  updatedAt: string;
  entry: "manual" | "import";
  externalName?: string;
};
export type CostPlan = {
  transferFee: number | null;
  upfrontExtras: number | null;
  monthlyWageThousands: number | null;
  rightsPct: number;
  source: string;
  note: string;
  updatedAt: string;
};
export type ScoutingAssessment = {
  tactical: number | null;
  need: number | null;
  opinion: number | null;
  project: number | null;
  note: string;
  source: string;
  updatedAt: string;
};
export type Criterion =
  "tactical" | "need" | "opinion" | "financial" | "project";
export type RecommendationPolicy = {
  weights: Record<Criterion, number>;
  objective: "immediate" | "development" | "depth";
  monthlyWageCapThousands: number | null;
  maxReferenceAgeDays: number;
};
export type RecommendationState = {
  references: Record<string, ExternalReference>;
  plans: Record<string, CostPlan>;
  assessments: Record<string, ScoutingAssessment>;
  policy: RecommendationPolicy;
};
export const criterionLabels: Record<Criterion, string> = {
  tactical: "Encaixe tático",
  need: "Necessidade do elenco",
  opinion: "Avaliação da equipe",
  financial: "Relação valor/custo",
  project: "Adequação ao projeto",
};
export const objectiveLabels = {
  immediate: "Resultado imediato",
  development: "Desenvolvimento e revenda",
  depth: "Profundidade do elenco",
};
export function emptyRecommendation(): RecommendationState {
  return {
    references: {},
    plans: {},
    assessments: {},
    policy: {
      weights: {
        tactical: 30,
        need: 20,
        opinion: 25,
        financial: 15,
        project: 10,
      },
      objective: "immediate",
      monthlyWageCapThousands: null,
      maxReferenceAgeDays: 180,
    },
  };
}
export const planKey = (state: AppState, id: string) => `${state.clubId}|${id}`;
export const assessmentKey = (state: AppState, slotId: string, id: string) =>
  `${state.clubId}|${state.formation}|${state.recommendation.policy.objective}|${slotId}|${id}`;
export const costPlan = (state: AppState, id: string) =>
  state.recommendation.plans[planKey(state, id)];
export function plannedOutlay(
  state: AppState,
  p: Pick<Player, "id" | "estimatedFee">,
) {
  if (state.squadIds.includes(p.id)) return 0;
  const plan = costPlan(state, p.id);
  return plan?.transferFee !== null && plan?.transferFee !== undefined
    ? Number((plan.transferFee + (plan.upfrontExtras ?? 0)).toFixed(8))
    : p.estimatedFee;
}
export function costOrigin(state: AppState, p: Player) {
  return state.squadIds.includes(p.id)
    ? "Elenco próprio"
    : costPlan(state, p.id)?.transferFee != null
      ? "Custo planejado"
      : "Custo simulado";
}
export function referenceInBrl(
  ref: ExternalReference | undefined,
  maxAge = 180,
  on = todayInBrazil(),
) {
  if (!ref)
    return {
      low: null,
      high: null,
      midpoint: null,
      reason: "Referência externa não cadastrada",
    };
  if (ref.asOf > on)
    return {
      low: null,
      high: null,
      midpoint: null,
      reason: "Referência com data futura",
    };
  const age = Math.floor((Date.parse(on) - Date.parse(ref.asOf)) / 86400000);
  if (age > maxAge)
    return {
      low: null,
      high: null,
      midpoint: null,
      reason: `Referência com mais de ${maxAge} dias`,
    };
  const rate = ref.currency === "BRL" ? 1 : ref.rateToBrl;
  if (
    rate === null ||
    rate <= 0 ||
    (ref.currency !== "BRL" &&
      (!ref.fxDate || ref.fxDate > on || !ref.fxSource))
  )
    return {
      low: null,
      high: null,
      midpoint: null,
      reason: "Conversão para reais não documentada",
    };
  return {
    low: ref.low * rate,
    high: ref.high * rate,
    midpoint: ((ref.low + ref.high) / 2) * rate,
    reason: null,
  };
}
export function contextualRecommendation(
  state: AppState,
  slotId: string,
  p: Player,
  on = todayInBrazil(),
) {
  const assessment =
    state.recommendation.assessments[assessmentKey(state, slotId, p.id)];
  const policy = state.recommendation.policy;
  const plan = costPlan(state, p.id);
  const ref = state.recommendation.references[p.id];
  const value = referenceInBrl(ref, policy.maxReferenceAgeDays, on);
  let financial: number | null = null;
  let financialReason = value.reason;
  if (state.squadIds.includes(p.id)) {
    financial = 10;
    financialReason =
      "Elenco próprio: nota financeira 10 por não exigir desembolso inicial adicional. A qualidade é avaliada nos demais critérios.";
  } else if (!financialReason) {
    if (value.midpoint === null || value.midpoint <= 0)
      financialReason = "Referência sem valor positivo para comparação";
    else if (ref!.rightsPct !== 100)
      financialReason = "Referência não representa 100% dos direitos";
    else if (!plan || plan.transferFee === null || plan.upfrontExtras === null)
      financialReason =
        "Informe taxa e despesas iniciais; use zero só quando conhecido";
    else if (plan.rightsPct !== ref!.rightsPct)
      financialReason = "Plano e referência usam participações diferentes";
    else {
      const total = plan.transferFee + plan.upfrontExtras;
      financial =
        total === 0 ? 10 : Math.min(10, (5 * value.midpoint!) / total);
      financialReason = `5 × referência central ÷ desembolso inicial; limitado a 10. Referência central em reais: ${value.midpoint!.toFixed(2)} mi; desembolso: ${total.toFixed(2)} mi.`;
    }
  }
  const raw: Record<Criterion, number | null> = {
    tactical: assessment?.tactical ?? null,
    need: assessment?.need ?? null,
    opinion: assessment?.opinion ?? state.evaluations[p.id]?.grade ?? null,
    financial,
    project: assessment?.project ?? null,
  };
  const totalWeight = Object.values(policy.weights).reduce((a, b) => a + b, 0);
  const parts = (Object.keys(criterionLabels) as Criterion[]).map((key) => ({
    key,
    label: criterionLabels[key],
    value: raw[key] === null ? null : Number(raw[key]!.toFixed(2)),
    weight: policy.weights[key],
    share: totalWeight ? policy.weights[key] / totalWeight : 0,
    points:
      raw[key] === null
        ? null
        : totalWeight
          ? (raw[key]! * policy.weights[key]) / totalWeight
          : 0,
    reason:
      key === "financial"
        ? financialReason
        : raw[key] === null
          ? "Avaliação não informada"
          : key === "opinion" &&
              assessment?.opinion == null &&
              state.evaluations[p.id]
            ? "Nota registrada no caderno da equipe"
            : "Julgamento registrado para este contexto",
  }));
  const active = parts.filter((c) => c.weight > 0);
  const known = active.filter((c) => c.value !== null);
  const knownWeight = known.reduce((s, c) => s + c.weight, 0);
  const complete = totalWeight > 0 && active.every((c) => c.value !== null);
  // A nota final só existe com todos os critérios ativos. Nenhum dado ausente vira zero.
  const score = complete
    ? Number(known.reduce((s, c) => s + c.points!, 0).toFixed(2))
    : null;
  return {
    score,
    coverage: totalWeight ? Math.round((100 * knownWeight) / totalWeight) : 0,
    parts,
    missing: active.filter((c) => c.value === null).map((c) => c.label),
    objective: policy.objective,
    assessment,
    reference: value,
    costOrigin: costOrigin(state, p),
  };
}

export function parseRecommendation(input: unknown): RecommendationState {
  if (input === undefined) return emptyRecommendation();
  const record = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);
  const bounded = (v: unknown, max: number, min = 0): v is number =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  const nullable = (v: unknown, max: number) => v === null || bounded(v, max);
  const text = (v: unknown, max = 2000): v is string =>
    typeof v === "string" && v.length <= max;
  const url = (v: unknown, required = false): v is string => {
    if (!text(v)) return false;
    if (!v) return !required;
    try {
      return ["http:", "https:"].includes(new URL(v).protocol);
    } catch {
      return false;
    }
  };
  const date = (v: unknown): v is string =>
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v;
  const timestamp = (v: unknown): v is string =>
    typeof v === "string" && Number.isFinite(Date.parse(v));
  const knownId = (v: string) => players.some((p) => p.id === v);
  const fail = (): never => {
    throw Error(
      "Arquivo inválido: confira referências externas, custos e critérios de recomendação.",
    );
  };
  if (
    !record(input) ||
    !record(input.references) ||
    !record(input.plans) ||
    !record(input.assessments) ||
    !record(input.policy)
  )
    return fail();
  const result = emptyRecommendation();
  for (const [id, r] of Object.entries(input.references)) {
    if (
      !knownId(id) ||
      !record(r) ||
      !["CIES", "TransferRoom", "Outro"].includes(String(r.provider)) ||
      !bounded(r.low, 10000) ||
      !bounded(r.high, 10000) ||
      r.high < r.low ||
      !["BRL", "EUR", "USD"].includes(String(r.currency)) ||
      !date(r.asOf) ||
      !url(r.source, true) ||
      !bounded(r.rightsPct, 100, 1) ||
      !text(r.conditions, 1000) ||
      !r.conditions.trim() ||
      !["manual", "import"].includes(String(r.entry)) ||
      (r.externalName !== undefined && !text(r.externalName, 200)) ||
      !timestamp(r.updatedAt) ||
      !nullable(r.rateToBrl, 1000) ||
      r.rateToBrl === 0 ||
      (r.fxDate !== null && !date(r.fxDate)) ||
      !url(r.fxSource)
    )
      return fail();
    if (
      r.currency === "BRL" &&
      (r.rateToBrl !== 1 || r.fxDate !== null || r.fxSource !== "")
    )
      return fail();
    if (
      r.currency !== "BRL" &&
      ((r.rateToBrl === null) !== (r.fxDate === null) ||
        (r.rateToBrl === null) !== (r.fxSource === ""))
    )
      return fail();
    result.references[id] = {
      provider: r.provider as ExternalReference["provider"],
      low: r.low,
      high: r.high,
      currency: r.currency as ExternalReference["currency"],
      asOf: r.asOf,
      source: r.source,
      rightsPct: r.rightsPct,
      conditions: r.conditions,
      rateToBrl: r.rateToBrl as number | null,
      fxDate: r.fxDate as string | null,
      fxSource: r.fxSource,
      updatedAt: r.updatedAt,
      entry: r.entry as ExternalReference["entry"],
      ...(r.externalName ? { externalName: r.externalName as string } : {}),
    };
  }
  for (const [key, p] of Object.entries(input.plans)) {
    const [clubId, id, ...rest] = key.split("|");
    if (
      rest.length ||
      !clubs.some((c) => c.id === clubId) ||
      !knownId(id) ||
      !record(p) ||
      !nullable(p.transferFee, 10000) ||
      !nullable(p.upfrontExtras, 10000) ||
      (typeof p.transferFee === "number" &&
        typeof p.upfrontExtras === "number" &&
        p.transferFee + p.upfrontExtras > 10000) ||
      !nullable(p.monthlyWageThousands, 1000000) ||
      !bounded(p.rightsPct, 100, 1) ||
      !url(p.source) ||
      !text(p.note, 1000) ||
      !timestamp(p.updatedAt)
    )
      return fail();
    result.plans[key] = {
      transferFee: p.transferFee as number | null,
      upfrontExtras: p.upfrontExtras as number | null,
      monthlyWageThousands: p.monthlyWageThousands as number | null,
      rightsPct: p.rightsPct,
      source: p.source,
      note: p.note,
      updatedAt: p.updatedAt,
    };
  }
  for (const [key, a] of Object.entries(input.assessments)) {
    const [clubId, formation, objective, slotId, id, ...rest] = key.split("|");
    if (
      rest.length ||
      !clubs.some((c) => c.id === clubId) ||
      !["immediate", "development", "depth"].includes(objective) ||
      !formations.includes(formation as (typeof formations)[number]) ||
      !getSlots(formation as (typeof formations)[number]).some(
        (s) => s.id === slotId,
      ) ||
      !knownId(id) ||
      !record(a) ||
      !["tactical", "need", "opinion", "project"].every((k) =>
        nullable(a[k], 10),
      ) ||
      !text(a.note, 2000) ||
      !a.note.trim() ||
      !url(a.source) ||
      !timestamp(a.updatedAt)
    )
      return fail();
    result.assessments[key] = {
      tactical: a.tactical as number | null,
      need: a.need as number | null,
      opinion: a.opinion as number | null,
      project: a.project as number | null,
      note: a.note,
      source: a.source,
      updatedAt: a.updatedAt,
    };
  }
  const p = input.policy;
  const weights = p.weights;
  if (
    !record(weights) ||
    !Object.keys(criterionLabels).every((k) => bounded(weights[k], 100)) ||
    Object.keys(weights).length !== 5 ||
    Object.values(weights)
      .map(Number)
      .reduce((s, v) => s + v, 0) <= 0 ||
    !["immediate", "development", "depth"].includes(String(p.objective)) ||
    !nullable(p.monthlyWageCapThousands, 1000000) ||
    !bounded(p.maxReferenceAgeDays, 3650, 1) ||
    !Number.isInteger(p.maxReferenceAgeDays)
  )
    return fail();
  result.policy = {
    weights: Object.fromEntries(
      Object.keys(criterionLabels).map((k) => [k, weights[k]]),
    ) as Record<Criterion, number>,
    objective: p.objective as RecommendationPolicy["objective"],
    monthlyWageCapThousands: p.monthlyWageCapThousands as number | null,
    maxReferenceAgeDays: p.maxReferenceAgeDays,
  };
  return result;
}
