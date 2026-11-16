import type { Player, Position } from "./data.ts";
import { ageOn, todayInBrazil } from "./valuation.ts";

export const FREE_METHOD = "historico-br-idade-posicao-v1";
export const FREE_MIN = 5;
export const FREE_SOURCE = "https://github.com/dcaribou/transfermarkt-datasets";
export const FREE_STATUS =
  "https://github.com/dcaribou/transfermarkt-datasets/discussions/383";
export type FreeDeal = {
  id: string;
  playerId: string;
  name: string;
  birthDate: string;
  position: Position;
  date: string;
  buyer: string;
  seller: string;
  feeEur: number;
  source: string;
};
export type FreeCollection = {
  version: 1;
  retrievedAt: string;
  through: string;
  source: string;
  license: "CC0-1.0";
  upstreamPaused: boolean;
  deals: FreeDeal[];
  excluded: Record<string, number>;
};
const positions = ["GOL", "ZAG", "LE", "LD", "VOL", "MEI", "PE", "PD", "CA"];
const validDate = (v: unknown): v is string =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const url = (v: unknown) => {
  try {
    return (
      typeof v === "string" && ["https:", "http:"].includes(new URL(v).protocol)
    );
  } catch {
    return false;
  }
};
export function validateFree(input: unknown): asserts input is FreeCollection {
  if (!input || typeof input !== "object")
    throw Error("Base gratuita inválida.");
  const d = input as FreeCollection;
  if (
    d.version !== 1 ||
    !validDate(d.through) ||
    typeof d.retrievedAt !== "string" ||
    !Number.isFinite(Date.parse(d.retrievedAt)) ||
    !url(d.source) ||
    d.license !== "CC0-1.0" ||
    typeof d.upstreamPaused !== "boolean" ||
    !Array.isArray(d.deals) ||
    d.deals.length > 10000 ||
    !d.excluded ||
    Object.values(d.excluded).some((n) => !Number.isInteger(n) || n < 0)
  )
    throw Error("Metadados da base gratuita inválidos.");
  const ids = new Set<string>();
  for (const r of d.deals) {
    if (
      !r ||
      typeof r !== "object" ||
      typeof r.id !== "string" ||
      !r.id ||
      ids.has(r.id) ||
      typeof r.playerId !== "string" ||
      !r.playerId ||
      !validDate(r.date) ||
      r.date > d.through ||
      !validDate(r.birthDate) ||
      !positions.includes(r.position) ||
      !Number.isFinite(r.feeEur) ||
      r.feeEur <= 0 ||
      r.feeEur > 1e9 ||
      !url(r.source) ||
      [r.name, r.buyer, r.seller].some(
        (v) => typeof v !== "string" || !v.trim() || v.length > 250,
      ) ||
      ageOn(r.birthDate, r.date) < 15 ||
      ageOn(r.birthDate, r.date) > 45
    )
      throw Error("Operação inválida na base gratuita.");
    ids.add(r.id);
  }
}
export function freeEstimate(
  target: Pick<Player, "position" | "birthDate" | "age">,
  data: FreeCollection,
  on = todayInBrazil(),
  excludePlayerId?: string,
) {
  const age = target.birthDate ? ageOn(target.birthDate, on) : target.age;
  const cutoff = on < data.through ? on : data.through;
  const start = `${Number(cutoff.slice(0, 4)) - 4}${cutoff.slice(4)}`;
  const seen = new Set<string>();
  const candidates = data.deals
    .filter(
      (d) =>
        (!!target.birthDate || !!excludePlayerId) &&
        d.date <= cutoff &&
        d.date >= start &&
        d.position === target.position &&
        d.playerId !== excludePlayerId &&
        (!target.birthDate || d.birthDate !== target.birthDate) &&
        age !== null &&
        Math.abs(ageOn(d.birthDate, d.date) - age) <= 4,
    )
    .sort(
      (a, b) =>
        Math.abs(ageOn(a.birthDate, a.date) - age!) -
          Math.abs(ageOn(b.birthDate, b.date) - age!) ||
        b.date.localeCompare(a.date) ||
        a.id.localeCompare(b.id),
    )
    .filter((d) => {
      if (seen.has(d.playerId)) return false;
      seen.add(d.playerId);
      return true;
    })
    .slice(0, 15);
  const values = candidates.map((d) => d.feeEur).sort((a, b) => a - b);
  const percentile = (q: number) => {
    const i = (values.length - 1) * q;
    return (
      values[Math.floor(i)] +
      (values[Math.ceil(i)] - values[Math.floor(i)]) * (i % 1)
    );
  };
  const ready =
    values.length >= FREE_MIN && age !== null && age >= 15 && age <= 45;
  return {
    method: FREE_METHOD,
    age,
    cutoff,
    start,
    comparables: candidates,
    status: ready ? "reference" : "insufficient",
    low: ready ? percentile(0.25) : null,
    median: ready ? percentile(0.5) : null,
    high: ready ? percentile(0.75) : null,
    stale: (Date.parse(on) - Date.parse(data.through)) / 86400000 > 90,
  };
}
export function freeBacktest(data: FreeCollection) {
  // A chronological holdout: operations in the most recent calendar year.
  const split = `${data.through.slice(0, 4)}-01-01`;
  const training = { ...data, deals: data.deals.filter((d) => d.date < split) };
  const test = data.deals.filter((d) => d.date >= split);
  const errors: number[] = [],
    baseline: number[] = [],
    absolute: number[] = [];
  const seen = new Set<string>();
  for (const d of test) {
    if (seen.has(d.playerId)) continue;
    seen.add(d.playerId);
    const result = freeEstimate(
      { position: d.position, birthDate: d.birthDate, age: null },
      training,
      d.date,
      d.playerId,
    );
    const population = training.deals
      .filter((t) => t.playerId !== d.playerId && t.date >= result.start)
      .map((t) => t.feeEur)
      .sort((a, b) => a - b);
    if (result.median === null || !population.length) continue;
    const m =
      population.length % 2
        ? population[Math.floor(population.length / 2)]
        : (population[population.length / 2 - 1] +
            population[population.length / 2]) /
          2;
    errors.push((Math.abs(result.median - d.feeEur) / d.feeEur) * 100);
    baseline.push((Math.abs(m - d.feeEur) / d.feeEur) * 100);
    absolute.push(Math.abs(result.median - d.feeEur));
  }
  const median = (values: number[]) => {
    if (!values.length) return null;
    const s = [...values].sort((a, b) => a - b);
    return s.length % 2
      ? s[Math.floor(s.length / 2)]
      : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  };
  return {
    split,
    testCount: test.length,
    count: errors.length,
    medianPercentageError: median(errors),
    baselinePercentageError: median(baseline),
    medianAbsoluteEur: median(absolute),
  };
}
