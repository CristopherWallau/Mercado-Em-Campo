import { todayInBrazil } from "./valuation.ts";

export const observationMetrics = {
  goals: "Gols",
  nonPenaltyGoals: "Gols sem pênaltis",
  assists: "Assistências",
  xg: "Gols esperados (xG)",
  xa: "Assistências esperadas (xA)",
  keyPasses: "Passes para finalização",
  progressivePasses: "Passes progressivos",
  interceptions: "Interceptações",
  recoveries: "Recuperações",
  aerialDuels: "Duelos aéreos",
  aerialWins: "Duelos aéreos ganhos",
  groundDuels: "Duelos no chão",
  groundWins: "Duelos no chão ganhos",
} as const;
export type ObservationMetric = keyof typeof observationMetrics;
export type PocObservation = {
  schemaVersion: 1;
  season: string;
  competition: string;
  minutes: number;
  appearances: number | null;
  metrics: Record<ObservationMetric, number | null>;
  source: string;
  checkedOn: string;
};
const bounded = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1_000_000;
export function parseObservation(
  input: unknown,
  on = todayInBrazil(),
): PocObservation {
  if (!input || typeof input !== "object")
    throw Error("Estatísticas inválidas.");
  const o = input as PocObservation;
  if (
    o.schemaVersion !== 1 ||
    typeof o.season !== "string" ||
    !o.season.trim() ||
    o.season.length > 60 ||
    typeof o.competition !== "string" ||
    !o.competition.trim() ||
    o.competition.length > 160 ||
    !bounded(o.minutes) ||
    (o.appearances !== null &&
      (!bounded(o.appearances) || !Number.isInteger(o.appearances))) ||
    !o.metrics ||
    typeof o.metrics !== "object"
  )
    throw Error("Informe período, competição e minutos válidos.");
  if (
    typeof o.checkedOn !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(o.checkedOn) ||
    !Number.isFinite(Date.parse(o.checkedOn)) ||
    new Date(o.checkedOn).toISOString().slice(0, 10) !== o.checkedOn ||
    o.checkedOn > on
  )
    throw Error("Data de consulta inválida ou futura; use AAAA-MM-DD.");
  try {
    if (
      typeof o.source !== "string" ||
      o.source.length > 2000 ||
      !["http:", "https:"].includes(new URL(o.source).protocol)
    )
      throw Error();
  } catch {
    throw Error("Informe uma fonte HTTP ou HTTPS para as estatísticas.");
  }
  const metrics = {} as PocObservation["metrics"];
  for (const k of Object.keys(observationMetrics) as ObservationMetric[]) {
    const n = o.metrics[k];
    if (
      n !== null &&
      (!bounded(n) || (!["xg", "xa"].includes(k) && !Number.isInteger(n)))
    )
      throw Error(
        `Valor inválido: ${observationMetrics[k]}. Use totais do período.`,
      );
    metrics[k] = n;
  }
  for (const [wins, total] of [
    ["aerialWins", "aerialDuels"],
    ["groundWins", "groundDuels"],
  ] as const)
    if (
      metrics[wins] !== null &&
      metrics[total] !== null &&
      metrics[wins]! > metrics[total]!
    )
      throw Error("Duelos ganhos não podem superar os disputados.");
  if (
    metrics.nonPenaltyGoals !== null &&
    metrics.goals !== null &&
    metrics.nonPenaltyGoals > metrics.goals
  )
    throw Error("Gols sem pênaltis não podem superar o total de gols.");
  if (
    o.minutes === 0 &&
    Object.values(metrics).some((n) => n !== null && n > 0)
  )
    throw Error("Há eventos positivos sem minutos jogados; confira a amostra.");
  if (o.appearances === 0 && o.minutes > 0)
    throw Error(
      "Minutos positivos exigem pelo menos um jogo ou jogos não informados.",
    );
  if (!Object.values(metrics).some((n) => n !== null))
    throw Error("Informe pelo menos um indicador; campos vazios não são zero.");
  return {
    schemaVersion: 1,
    season: o.season.trim(),
    competition: o.competition.trim(),
    minutes: o.minutes,
    appearances: o.appearances,
    metrics,
    source: o.source.trim(),
    checkedOn: o.checkedOn,
  };
}
export function derivedObservation(o: PocObservation) {
  const per90 = Object.fromEntries(
    (Object.keys(observationMetrics) as ObservationMetric[]).map((k) => [
      k,
      o.minutes > 0 && o.metrics[k] !== null
        ? (o.metrics[k]! * 90) / o.minutes
        : null,
    ]),
  ) as Record<ObservationMetric, number | null>;
  const success = (wins: ObservationMetric, total: ObservationMetric) =>
    o.metrics[total] !== null &&
    o.metrics[total]! > 0 &&
    o.metrics[wins] !== null
      ? (o.metrics[wins]! * 100) / o.metrics[total]!
      : null;
  return {
    per90,
    aerialSuccessPct: success("aerialWins", "aerialDuels"),
    groundSuccessPct: success("groundWins", "groundDuels"),
    warnings: [
      ...(o.minutes < 450
        ? [
            "Menos de 450 minutos: amostra pequena para interpretar taxas. O limiar é operacional, não uma validação estatística.",
          ]
        : []),
      "Compare função, período e competição antes de usar os indicadores em uma nota.",
    ],
  };
}
