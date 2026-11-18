import { readDelimited, bulkNumber } from "./bulk-import.ts";
import { pocPlayers } from "./poc.ts";
import type { PocConfig } from "./poc.ts";
import { pocStudies } from "./poc-studies.ts";
import { observationMetrics, parseObservation } from "./poc-observations.ts";
import type { ObservationMetric, PocObservation } from "./poc-observations.ts";

export const observationColumns = {
  id: "jogador_id",
  name: "jogador",
  season: "temporada",
  competition: "competicao",
  minutes: "minutos",
  appearances: "jogos",
  goals: "gols",
  nonPenaltyGoals: "gols_sem_penaltis",
  assists: "assistencias",
  xg: "xg",
  xa: "xa",
  keyPasses: "passes_para_finalizacao",
  progressivePasses: "passes_progressivos",
  interceptions: "interceptacoes",
  recoveries: "recuperacoes",
  aerialDuels: "duelos_aereos",
  aerialWins: "duelos_aereos_ganhos",
  groundDuels: "duelos_no_chao",
  groundWins: "duelos_no_chao_ganhos",
  source: "fonte",
  checkedOn: "consultado_em",
} as const;
export type ObservationPreview = {
  line: number;
  id: string;
  name: string;
  observation?: PocObservation;
  error: string | null;
};
export type ObservationStore = Record<string, PocObservation>;
const known = new Map(pocPlayers.map((p) => [p.id, p]));
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function observationTemplate() {
  const quote = (s: string) => `"${s.replaceAll('"', '""')}"`;
  const ids = [...new Set(pocStudies.flatMap((s) => [...s.candidateIds]))];
  return (
    "\uFEFF" +
    [
      Object.values(observationColumns).join(";"),
      ...ids.map((id) =>
        Object.keys(observationColumns)
          .map((k) =>
            quote(k === "id" ? id : k === "name" ? known.get(id)!.name : ""),
          )
          .join(";"),
      ),
    ].join("\r\n")
  );
}
export function previewObservations(
  text: string,
  locale: "pt-BR" | "en-US",
): ObservationPreview[] {
  const [headers, ...records] = readDelimited(text, {
    maxChars: 2_000_000,
    maxRows: 10_000,
  });
  const normalized = headers.map(normalize);
  if (new Set(normalized).size !== headers.length)
    throw Error("Há colunas duplicadas na planilha.");
  for (const required of [
    "jogador_id",
    "temporada",
    "competicao",
    "minutos",
    "fonte",
    "consultado_em",
  ])
    if (!normalized.includes(normalize(required)))
      throw Error(`Falta a coluna ${required}. Baixe o modelo do estudo.`);
  const seen = new Set<string>();
  return records.map((cells, i) => {
    const cell = (key: keyof typeof observationColumns) =>
      cells[normalized.indexOf(normalize(observationColumns[key]))]?.trim() ??
      "";
    const id = cell("id");
    const player = known.get(id);
    try {
      if (cells.length !== headers.length)
        throw Error("Número de células diferente do cabeçalho.");
      if (!player)
        throw Error(
          "ID não cadastrado no estudo; use o modelo para evitar homônimos.",
        );
      if (cell("name") && normalize(cell("name")) !== normalize(player.name))
        throw Error("Nome não corresponde ao ID informado.");
      if (seen.has(id))
        throw Error(
          "Jogador duplicado neste lote; escolha um único período por importação.",
        );
      const number = (key: keyof typeof observationColumns) => {
        const value = cell(key);
        if (value && !/^[\d\s.,]+$/.test(value))
          throw Error(`Número inválido em ${observationColumns[key]}.`);
        return bulkNumber(value, locale);
      };
      const observation = parseObservation({
        schemaVersion: 1,
        season: cell("season"),
        competition: cell("competition"),
        minutes: number("minutes"),
        appearances: number("appearances"),
        metrics: Object.fromEntries(
          (Object.keys(observationMetrics) as ObservationMetric[]).map((k) => [
            k,
            number(k),
          ]),
        ),
        source: cell("source"),
        checkedOn: cell("checkedOn"),
      });
      seen.add(id);
      return { line: i + 2, id, name: player.name, observation, error: null };
    } catch (e) {
      return {
        line: i + 2,
        id,
        name: player?.name ?? cell("name"),
        error: (e as Error).message,
      };
    }
  });
}
export function parseObservationStore(raw: string | null): ObservationStore {
  if (!raw) return {};
  if (raw.length > 2_000_000)
    throw Error("Base de estatísticas maior que o limite.");
  const input = JSON.parse(raw);
  if (
    !input ||
    input.schemaVersion !== 1 ||
    !input.players ||
    typeof input.players !== "object" ||
    Array.isArray(input.players)
  )
    throw Error("Base de estatísticas inválida.");
  const result: ObservationStore = {};
  for (const [id, value] of Object.entries(input.players)) {
    if (!known.has(id))
      throw Error("Há um ID desconhecido na base de estatísticas.");
    result[id] = parseObservation(value);
  }
  return result;
}
export function applyObservations(
  config: PocConfig,
  store: ObservationStore,
  rows: ObservationPreview[],
  selectedLines: number[],
  overwrite: boolean,
) {
  const selected = rows.filter((r) => selectedLines.includes(r.line));
  if (
    !selected.length ||
    selectedLines.length !== new Set(selectedLines).size ||
    selected.length !== selectedLines.length ||
    selected.some((r) => r.error || !r.observation || !known.has(r.id)) ||
    new Set(selected.map((r) => r.id)).size !== selected.length
  )
    throw Error("Selecione apenas linhas válidas, sem duplicar jogadores.");
  if (
    !overwrite &&
    selected.some((r) => store[r.id] || config.inputs[r.id]?.observation)
  )
    throw Error(
      "Autorize substituir estatísticas existentes antes de atualizar esses jogadores.",
    );
  const nextStore = { ...store };
  const inputs = { ...config.inputs };
  for (const row of selected) {
    const observation = parseObservation(row.observation);
    nextStore[row.id] = structuredClone(observation);
    inputs[row.id] = {
      ...inputs[row.id],
      observation: structuredClone(observation),
    };
  }
  return {
    config: { ...config, inputs },
    store: nextStore,
    count: selected.length,
  };
}
export function attachMissingObservations(
  config: PocConfig,
  store: ObservationStore,
): PocConfig {
  const inputs = { ...config.inputs };
  for (const [id, observation] of Object.entries(store))
    if (inputs[id] && !inputs[id].observation)
      inputs[id] = { ...inputs[id], observation: structuredClone(observation) };
  return { ...config, inputs };
}
