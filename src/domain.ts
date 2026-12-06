import { mcGroups, mcScore } from "./mc-scores.ts";
import { players, slots, clubs } from "./data.ts";
import type { Player } from "./data.ts";
import { compatible, formations, getSlots } from "./formations.ts";
import type { Formation } from "./formations.ts";
import {
  emptyRecommendation,
  parseRecommendation,
  plannedOutlay,
  contextualRecommendation,
  costPlan,
} from "./recommendation.ts";
import type { RecommendationState } from "./recommendation.ts";
export type Evaluation = {
  grade: number;
  marketValue: number;
  note: string;
  source: string;
  author: string;
  updatedAt: string;
};
export type Transfer = {
  id: string;
  slotId: string;
  outId: string | null;
  inId: string;
  fee: number;
  at: string;
  /** true quando o atleta foi contratado (não estava no elenco). */
  hired?: boolean;
};
export type AppState = {
  schemaVersion: 2;
  clubId: string;
  formation: Formation;
  squadIds: string[];
  budget: number;
  foreignLimit: number;
  lineup: Record<string, string | null>;
  evaluations: Record<string, Evaluation>;
  favorites: string[];
  transfers: Transfer[];
  recommendation: RecommendationState;
};
export const STORAGE_KEY = "mercado-em-campo:v1";
export const findPlayer = (id: string): Player => {
  const player = players.find((p) => p.id === id);
  if (!player) throw new Error("Jogador não encontrado.");
  return player;
};
export const currentPlayers = (state: AppState) =>
  Object.values(state.lineup)
    .filter((id): id is string => !!id)
    .map(findPlayer);
export const isForeign = (player: Pick<Player, "country">) =>
  player.country !== "BR";
/** Limite padrão de estrangeiros no elenco (os elencos reais têm até 10). */
export const DEFAULT_FOREIGN_LIMIT = 11;
/** Estrangeiros no elenco inteiro (titulares e banco). */
export const foreignCount = (
  state: Pick<AppState, "squadIds">,
  resolve: (id: string) => Pick<Player, "country"> = findPlayer,
) => state.squadIds.map(resolve).filter(isForeign).length;
/** Regra antiga (só escalados), usada pelo estudo piloto. */
export const lineupForeignCount = (
  state: Pick<AppState, "lineup">,
  resolve: (id: string) => Pick<Player, "country"> = findPlayer,
) =>
  Object.values(state.lineup)
    .filter((id): id is string => !!id)
    .map(resolve)
    .filter(isForeign).length;
export const playerScore = (player: Player, state: AppState) => {
  const evaluation = state.evaluations[player.id];
  if (player.real) return mcScore(player);
  return evaluation
    ? Number((player.score * 0.55 + evaluation.grade * 0.45).toFixed(2))
    : player.score;
};
export const ownValue = (player: Player, state: AppState) =>
  state.evaluations[player.id]?.marketValue ?? player.baseValue;
export const acquisitionCost = (
  state: AppState,
  player: Pick<Player, "id" | "estimatedFee">,
) => plannedOutlay(state, player);
export function initialState(clubId = "demo"): AppState {
  const roster = players.filter((p) => p.clubId === clubId);
  const state: AppState = {
    schemaVersion: 2,
    clubId,
    formation: "4-3-3",
    budget: 15,
    foreignLimit: DEFAULT_FOREIGN_LIMIT,
    lineup:
      clubId === "demo"
        ? Object.fromEntries(slots.map((s) => [s.id, s.playerId]))
        : Object.fromEntries(
            [
              "gk",
              "rb",
              "cb1",
              "cb2",
              "lb",
              "dm",
              "cm1",
              "cm2",
              "lw",
              "st",
              "rw",
            ].map((id, i) => [id, roster[i]?.id ?? null]),
          ),
    squadIds:
      clubId === "demo"
        ? slots.map((s) => s.playerId)
        : roster.map((p) => p.id),
    evaluations: {},
    favorites: [],
    transfers: [],
    recommendation: emptyRecommendation(),
  };
  if (clubId === "demo") return state;
  const arranged = arrangeFormation(state, "4-3-3");
  // Escalação de referência da equipe: Thiago Maia é o titular do volante e
  // Bruno Henrique fica como opção de banco.
  if (clubId === "inter" && arranged.squadIds.includes("inter-thiago-maia")) {
    const lineup: AppState["lineup"] = {
      ...arranged.lineup,
      dm: "inter-thiago-maia",
    };
    for (const slot of Object.keys(lineup))
      if (slot !== "dm" && lineup[slot] === "inter-bruno-henrique")
        lineup[slot] = "inter-calebe";
    return { ...arranged, lineup };
  }
  return arranged;
}
export const eligibility = (
  state: AppState,
  slotId: string,
  candidate: Pick<Player, "id" | "country" | "position" | "estimatedFee">,
  resolve: (id: string) => Pick<Player, "country"> = findPlayer,
  foreignRule: "squad" | "lineup" = "squad",
): string[] => {
  const slot = getSlots(state.formation).find((s) => s.id === slotId);
  if (!slot) return ["Posição inválida"];
  if (candidate.id === state.lineup[slotId]) return [];
  const reasons: string[] = [];
  const wageCap = state.recommendation.policy.monthlyWageCapThousands;
  if (!state.squadIds.includes(candidate.id) && wageCap !== null) {
    const wage = costPlan(state, candidate.id)?.monthlyWageThousands;
    if (wage === null || wage === undefined)
      reasons.push("Salário não informado para o teto definido");
    else if (wage > wageCap) reasons.push("Acima do teto salarial por jogador");
  }
  if (candidate.country === "--") reasons.push("País não confirmado na fonte");
  if (!compatible(candidate, slot)) reasons.push("Posição incompatível");
  if (Object.values(state.lineup).includes(candidate.id))
    reasons.push("Já está escalado");
  if (
    Math.round(acquisitionCost(state, candidate) * 1e8) >
    Math.round(state.budget * 1e8)
  )
    reasons.push("Acima do orçamento");
  // Só contratar um estrangeiro consome vaga: quem já é do elenco já conta.
  const current = state.lineup[slotId] ? resolve(state.lineup[slotId]) : null;
  const overLimit =
    foreignRule === "lineup"
      ? lineupForeignCount(state, resolve) -
          Number(!!current && isForeign(current)) +
          Number(isForeign(candidate)) >
        state.foreignLimit
      : !state.squadIds.includes(candidate.id) &&
        isForeign(candidate) &&
        foreignCount(state, resolve) + 1 > state.foreignLimit;
  if (overLimit) reasons.push("Limite de estrangeiros");
  return reasons;
};
export const recommendations = (state: AppState, slotId: string) => {
  const slot = getSlots(state.formation).find((s) => s.id === slotId);
  if (!slot) return [];
  const group = mcGroups[state.lineup[slotId] ?? ""];
  return players
    .filter(
      (p) =>
        (!group || group.includes(p.id)) &&
        !!p.real === (state.clubId !== "demo") &&
        compatible(p, slot) &&
        (p.id === state.lineup[slotId] ||
          !Object.values(state.lineup).includes(p.id)),
    )
    .map((player) => {
      return {
        player,
        reasons: eligibility(state, slotId, player),
        analysis: null as ReturnType<typeof contextualRecommendation> | null,
        score: playerScore(player, state),
        current: player.id === state.lineup[slotId],
      };
    })
    .sort(
      (a, b) =>
        Number(a.reasons.length > 0) - Number(b.reasons.length > 0) ||
        Number(b.analysis?.score !== null && !!b.analysis) -
          Number(a.analysis?.score !== null && !!a.analysis) ||
        b.score - a.score ||
        Number(b.current) - Number(a.current) ||
        acquisitionCost(state, a.player) - acquisitionCost(state, b.player),
    );
};
export const transferPlayer = (
  state: AppState,
  slotId: string,
  playerId: string,
): AppState => {
  const player = findPlayer(playerId);
  const reasons = eligibility(state, slotId, player);
  if (reasons.length) throw new Error(reasons.join(" · "));
  if (state.lineup[slotId] === playerId)
    throw new Error("Este jogador já ocupa a posição.");
  const fee = acquisitionCost(state, player);
  return {
    ...state,
    budget: Number((state.budget - fee).toFixed(8)),
    squadIds: [...new Set([...state.squadIds, playerId])],
    lineup: { ...state.lineup, [slotId]: playerId },
    transfers: [
      ...state.transfers,
      {
        id: crypto.randomUUID(),
        slotId,
        outId: state.lineup[slotId],
        inId: playerId,
        fee,
        at: new Date().toISOString(),
        hired: !state.squadIds.includes(playerId),
      },
    ],
  };
};
/** Desfaz a última troca: devolve o titular, o orçamento e, se foi contratação, o elenco. */
export const undoLastTransfer = (state: AppState): AppState => {
  const last = state.transfers.at(-1);
  if (!last) throw new Error("Não há troca para desfazer.");
  if (state.lineup[last.slotId] !== last.inId)
    throw new Error(
      "A escalação mudou depois desta troca. Restaure o elenco para recomeçar.",
    );
  if (last.outId && Object.values(state.lineup).includes(last.outId))
    throw new Error(
      "O jogador que saiu já está em outra posição. Restaure o elenco para recomeçar.",
    );
  const hired = last.hired ?? last.fee > 0;
  return {
    ...state,
    budget: Number((state.budget + last.fee).toFixed(8)),
    squadIds: hired
      ? state.squadIds.filter((id) => id !== last.inId)
      : state.squadIds,
    lineup: { ...state.lineup, [last.slotId]: last.outId },
    transfers: state.transfers.slice(0, -1),
  };
};
/** Volta ao elenco, orçamento e escalação iniciais do clube, mantendo preferências. */
export const resetScenario = (state: AppState): AppState => ({
  ...initialState(state.clubId),
  foreignLimit: state.foreignLimit,
  evaluations: state.evaluations,
  favorites: state.favorites,
  recommendation: state.recommendation,
});
/** Nota média dos titulares escalados. */
export const teamScore = (state: AppState) => {
  const active = currentPlayers(state);
  return active.length
    ? active.reduce((n, p) => n + playerScore(p, state), 0) / active.length
    : 0;
};
export function arrangeFormation(
  state: AppState,
  formation: Formation,
): AppState {
  if (!formations.includes(formation)) throw new Error("Formação inválida.");
  const next = {
    ...state,
    formation,
    lineup: Object.fromEntries(
      slots.map((s) => [s.id, null]),
    ) as AppState["lineup"],
  };
  const candidates = [
    ...new Set([
      ...Object.values(state.lineup).filter((id): id is string => !!id),
      ...state.squadIds,
    ]),
  ];
  const ordered = [...getSlots(formation)].sort(
    (a, b) =>
      Number(["MEI", "VOL"].includes(a.position)) -
      Number(["MEI", "VOL"].includes(b.position)),
  );
  // First preserve every compatible starter; only then use bench players.
  for (const slot of ordered) {
    const id = state.lineup[slot.id];
    if (id && eligibility(next, slot.id, findPlayer(id)).length === 0)
      next.lineup[slot.id] = id;
  }
  for (const slot of ordered) {
    if (next.lineup[slot.id]) continue;
    const choices = [state.lineup[slot.id], ...candidates].filter(
      (id): id is string => !!id,
    );
    const id = choices.find(
      (id) => eligibility(next, slot.id, findPlayer(id)).length === 0,
    );
    if (id) next.lineup[slot.id] = id;
  }
  return next;
}
export const clearLineup = (state: AppState): AppState => ({
  ...state,
  lineup: Object.fromEntries(slots.map((s) => [s.id, null])),
});
export function swapSlots(state: AppState, from: string, to: string): AppState {
  const positions = getSlots(state.formation);
  const a = positions.find((s) => s.id === from);
  const b = positions.find((s) => s.id === to);
  if (!a || !b) throw new Error("Posição inválida.");
  const first = state.lineup[from];
  const second = state.lineup[to];
  if (
    (first && !compatible(findPlayer(first), b)) ||
    (second && !compatible(findPlayer(second), a))
  )
    throw new Error("Os atletas não são compatíveis com essas posições.");
  return { ...state, lineup: { ...state.lineup, [from]: second, [to]: first } };
}
export const safeSource = (source: string): boolean => {
  if (!source) return true;
  try {
    return ["https:", "http:"].includes(new URL(source).protocol);
  } catch {
    return false;
  }
};
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const bounded = (value: unknown, max: number): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= max;
const validDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
export const parseState = (input: unknown): AppState => {
  const fail = (): never => {
    throw new Error(
      "Arquivo inválido ou incompatível. Exporte uma simulação pelo próprio app.",
    );
  };
  if (!record(input)) return fail();
  const legacy = input.schemaVersion === 1;
  const formation = legacy ? "4-3-3" : input.formation;
  const clubId = legacy ? "demo" : input.clubId;
  if (
    (!legacy && input.schemaVersion !== 2) ||
    !formations.includes(formation as Formation) ||
    !clubs.some((c) => c.id === clubId) ||
    !bounded(input.budget, 10000) ||
    !bounded(input.foreignLimit, 40) ||
    !Number.isInteger(input.foreignLimit) ||
    !record(input.lineup) ||
    !record(input.evaluations) ||
    !Array.isArray(input.favorites) ||
    !Array.isArray(input.transfers)
  )
    return fail();
  const lineup: AppState["lineup"] = {};
  for (const slot of getSlots(formation as Formation)) {
    const id = input.lineup[slot.id];
    if (id === null && !legacy) {
      lineup[slot.id] = null;
      continue;
    }
    if (
      typeof id !== "string" ||
      !players.some(
        (p) =>
          p.id === id &&
          compatible(p, slot) &&
          !!p.real === (clubId !== "demo"),
      )
    )
      return fail();
    lineup[slot.id] = id;
  }
  const active = Object.values(lineup).filter((id): id is string => !!id);
  if (new Set(active).size !== active.length) return fail();
  const squadIds = legacy
    ? [...new Set([...slots.map((s) => s.playerId), ...active])]
    : input.squadIds;
  if (
    !Array.isArray(squadIds) ||
    squadIds.some(
      (id) =>
        typeof id !== "string" ||
        !players.some((p) => p.id === id && !!p.real === (clubId !== "demo")),
    ) ||
    active.some((id) => !squadIds.includes(id))
  )
    return fail();
  const evaluations: Record<string, Evaluation> = {};
  for (const [id, ev] of Object.entries(input.evaluations)) {
    if (
      !players.some((p) => p.id === id) ||
      !record(ev) ||
      !bounded(ev.grade, 10) ||
      !bounded(ev.marketValue, 10000) ||
      typeof ev.note !== "string" ||
      ev.note.length > 2000 ||
      typeof ev.author !== "string" ||
      ev.author.length > 100 ||
      !ev.author.trim() ||
      !ev.note.trim() ||
      typeof ev.source !== "string" ||
      ev.source.length > 2000 ||
      !safeSource(ev.source) ||
      !validDate(ev.updatedAt)
    )
      return fail();
    evaluations[id] = {
      grade: ev.grade,
      marketValue: ev.marketValue,
      note: ev.note,
      author: ev.author,
      source: ev.source,
      updatedAt: ev.updatedAt,
    };
  }
  if (
    input.favorites.some(
      (id) => typeof id !== "string" || !players.some((p) => p.id === id),
    )
  )
    return fail();
  const transfers: Transfer[] = [];
  for (const tr of input.transfers) {
    if (
      !record(tr) ||
      typeof tr.id !== "string" ||
      !slots.some((s) => s.id === tr.slotId) ||
      !players.some((p) => p.id === tr.inId) ||
      (tr.outId !== null && !players.some((p) => p.id === tr.outId)) ||
      !bounded(tr.fee, 10000) ||
      !validDate(tr.at)
    )
      return fail();
    transfers.push({
      id: tr.id,
      slotId: tr.slotId as string,
      inId: tr.inId as string,
      outId: tr.outId as string | null,
      fee: tr.fee,
      at: tr.at,
      ...(typeof tr.hired === "boolean" ? { hired: tr.hired } : {}),
    });
  }
  const state: AppState = {
    schemaVersion: 2,
    clubId: clubId as string,
    formation: formation as Formation,
    squadIds: [...new Set(squadIds as string[])],
    budget: input.budget,
    foreignLimit: input.foreignLimit,
    lineup,
    evaluations,
    favorites: [...new Set(input.favorites as string[])],
    transfers,
    recommendation: parseRecommendation(input.recommendation),
  };
  // Cenários antigos limitavam só os escalados; o limite agora vale para o
  // elenco, então sobe para caber os estrangeiros que já estão nele.
  const squadForeign = foreignCount(state);
  if (squadForeign > state.foreignLimit)
    state.foreignLimit = Math.max(DEFAULT_FOREIGN_LIMIT, squadForeign);
  return state;
};
