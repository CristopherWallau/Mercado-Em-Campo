import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  observationMetrics,
  parseObservation,
  derivedObservation,
} from "../src/poc-observations.ts";
import type { PocObservation } from "../src/poc-observations.ts";
import {
  observationColumns,
  previewObservations,
  observationTemplate,
  applyObservations,
  parseObservationStore,
  attachMissingObservations,
} from "../src/poc-data-import.ts";
import {
  initialPocStudy,
  parsePoc,
  rankPoc,
  pocCases,
  recordPocRound,
} from "../src/poc.ts";
import { todayInBrazil } from "../src/valuation.ts";
import { readDelimited } from "../src/bulk-import.ts";

function observation(): PocObservation {
  return {
    schemaVersion: 1,
    season: "2026",
    competition: "Competição sintética exclusiva do teste",
    minutes: 900,
    appearances: 10,
    metrics: {
      ...Object.fromEntries(
        Object.keys(observationMetrics).map((k) => [k, null]),
      ),
      goals: 5,
      assists: 0,
      xg: 3.5,
      aerialDuels: 20,
      aerialWins: 12,
    } as PocObservation["metrics"],
    source: "https://example.org/fixture-only",
    checkedOn: todayInBrazil(),
  };
}
function csv(rows: Record<string, string | number>[], separator = ";") {
  const q = (s: unknown) => `"${String(s ?? "").replaceAll('"', '""')}"`;
  return [
    Object.values(observationColumns).join(separator),
    ...rows.map((r) =>
      Object.keys(observationColumns)
        .map((k) => q(r[k]))
        .join(separator),
    ),
  ].join("\r\n");
}
const row = (id = "rivadavia-alex-arce") => ({
  id,
  season: "2026",
  competition: "Fixture; sintética",
  minutes: "900",
  appearances: "10",
  goals: "5",
  assists: "0",
  source: "https://example.org/fixture-only",
  checkedOn: todayInBrazil(),
});

test("modelo tem exatamente os quinze IDs dos grupos, sem inventar estatísticas ou fontes", () => {
  const [header, ...rows] = readDelimited(observationTemplate());
  assert.equal(rows.length, 15);
  assert.equal(new Set(rows.map((r) => r[0])).size, 15);
  assert.ok(rows.some((r) => r[0] === "inter-thiago-maia"));
  assert.ok(rows.every((r) => r.slice(2).every((s) => s === "")));
  assert.equal(header.length, Object.keys(observationColumns).length);
});
test("CSV e TSV preservam separadores em aspas, números locais e ausência diferente de zero", () => {
  for (const separator of [";", "\t", ","]) {
    const [preview] = previewObservations(
      csv([{ ...row(), minutes: "2.525", xg: "1,5" }], separator),
      "pt-BR",
    );
    assert.equal(preview.error, null);
    assert.equal(preview.observation!.minutes, 2525);
    assert.equal(preview.observation!.metrics.xg, 1.5);
    assert.equal(preview.observation!.metrics.assists, 0);
    assert.equal(preview.observation!.metrics.xa, null);
    assert.equal(preview.observation!.competition, "Fixture; sintética");
  }
  const [english] = previewObservations(
    csv([{ ...row(), minutes: "2,525", xg: "1.5" }]),
    "en-US",
  );
  assert.equal(english.observation!.minutes, 2525);
});
test("indicadores por 90 e percentuais mantêm totais e não dividem por zero", () => {
  const o = parseObservation(observation());
  const d = derivedObservation(o);
  assert.equal(d.per90.goals, 0.5);
  assert.equal(d.per90.assists, 0);
  assert.equal(d.per90.xa, null);
  assert.equal(d.aerialSuccessPct, 60);
  assert.equal(d.groundSuccessPct, null);
  const zero = observation();
  zero.minutes = 0;
  zero.appearances = 0;
  for (const key of Object.keys(zero.metrics) as (keyof typeof zero.metrics)[])
    if (zero.metrics[key] !== null) zero.metrics[key] = 0;
  const result = derivedObservation(parseObservation(zero));
  assert.equal(result.per90.goals, null);
  assert.equal(result.aerialSuccessPct, null);
  assert.ok(result.warnings.some((w) => w.includes("450")));
});
test("validação rejeita eventos inconsistentes, fontes inseguras, datas futuras e métricas ausentes", () => {
  const bad = [
    { ...observation(), source: "javascript:alert(1)" },
    { ...observation(), checkedOn: "9999-01-01" },
    { ...observation(), checkedOn: "2026-02-30" },
    { ...observation(), minutes: -1 },
    { ...observation(), minutes: 0 },
    { ...observation(), appearances: 0 },
    { ...observation(), metrics: { ...observation().metrics, aerialWins: 21 } },
    {
      ...observation(),
      metrics: { ...observation().metrics, nonPenaltyGoals: 6 },
    },
    { ...observation(), metrics: { ...observation().metrics, goals: 1.5 } },
  ];
  for (const o of bad) assert.throws(() => parseObservation(o));
  assert.throws(() =>
    parseObservation({
      ...observation(),
      metrics: Object.fromEntries(
        Object.keys(observationMetrics).map((k) => [k, null]),
      ),
    }),
  );
});
test("prévia identifica ID desconhecido, nome incompatível e duplicata sem criar jogadores", () => {
  const preview = previewObservations(
    csv([
      row(),
      row("id-nao-existe"),
      { ...row("crb-mikael"), name: "Outro jogador" },
      row(),
    ]),
    "pt-BR",
  );
  assert.equal(preview[0].error, null);
  assert.match(preview[1].error!, /ID não cadastrado/);
  assert.match(preview[2].error!, /Nome não corresponde/);
  assert.match(preview[3].error!, /duplicado/);
  assert.throws(
    () => previewObservations("jogador;gols\nArce;1", "pt-BR"),
    /coluna/,
  );
});
test("aplicação valida todo o lote selecionado, preserva notas/custos e exige consentimento para substituir", () => {
  const c = initialPocStudy("attack");
  c.inputs["rivadavia-alex-arce"].quality = 8;
  c.inputs["rivadavia-alex-arce"].fee = 30;
  c.inputs["rivadavia-alex-arce"].note = "Avaliação existente.";
  const before = JSON.stringify(c);
  const preview = previewObservations(
    csv([row(), row("nao-cadastrado")]),
    "pt-BR",
  );
  assert.throws(() => applyObservations(c, {}, preview, [2, 3], false));
  assert.equal(JSON.stringify(c), before);
  const result = applyObservations(c, {}, preview, [2], false);
  assert.equal(result.config.inputs["rivadavia-alex-arce"].quality, 8);
  assert.equal(result.config.inputs["rivadavia-alex-arce"].fee, 30);
  assert.equal(
    result.config.inputs["rivadavia-alex-arce"].note,
    "Avaliação existente.",
  );
  assert.equal(result.count, 1);
  assert.throws(
    () => applyObservations(result.config, result.store, preview, [2], false),
    /Autorize/,
  );
  assert.equal(
    applyObservations(result.config, result.store, preview, [2], true).count,
    1,
  );
  assert.throws(() => applyObservations(c, {}, preview, [2, 2], false));
});
test("base compartilhada reaproveita dados em outra posição sem sobrescrever o snapshot anterior", () => {
  const store = parseObservationStore(
    JSON.stringify({
      schemaVersion: 1,
      players: { "crb-crystopher": observation() },
    }),
  );
  const c = attachMissingObservations(initialPocStudy("midfield"), store);
  assert.equal(c.inputs["crb-crystopher"].observation!.minutes, 900);
  const newer = observation();
  newer.minutes = 1800;
  const retained = attachMissingObservations(c, { "crb-crystopher": newer });
  assert.equal(retained.inputs["crb-crystopher"].observation!.minutes, 900);
  assert.equal(store["crb-crystopher"].minutes, 900);
  assert.throws(() =>
    parseObservationStore(
      JSON.stringify({
        schemaVersion: 1,
        players: { desconhecido: observation() },
      }),
    ),
  );
});
test("estatísticas acompanham o relatório congeladas com derivados e não alteram ranking ou notas", () => {
  const c = initialPocStudy("attack");
  c.analyst = "Fixture A";
  for (const id of c.selected)
    Object.assign(c.inputs[id], {
      tactical: 7,
      quality: 7,
      project: 7,
      fee: 3,
      extras: 1,
      note: "Fixture sintética do teste.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese sintética.",
      },
    });
  const before = rankPoc(c).rows.map((r) => [r.id, r.score, r.cost, r.reasons]);
  c.inputs["rivadavia-alex-arce"].observation = observation();
  assert.deepEqual(
    rankPoc(c).rows.map((r) => [r.id, r.score, r.cost, r.reasons]),
    before,
  );
  const round = recordPocRound(
    c,
    "Fixture B",
    pocCases(c).map((s) => ({
      caseId: s.id,
      expectedId: "inter-alerrandro",
      reason: "Escolha sintética.",
    })),
    true,
  );
  assert.equal(round.statisticalEvidence!.length, 1);
  assert.equal(round.statisticalEvidence![0].derived.per90.goals, 0.5);
  c.inputs["rivadavia-alex-arce"].observation.minutes = 1800;
  assert.equal(round.statisticalEvidence![0].observation.minutes, 900);
  assert.equal(
    round.config.inputs["rivadavia-alex-arce"].observation!.minutes,
    900,
  );
  assert.throws(() =>
    parsePoc({
      ...c,
      inputs: {
        ...c.inputs,
        "rivadavia-alex-arce": {
          ...c.inputs["rivadavia-alex-arce"],
          observation: { ...observation(), source: "invalida" },
        },
      },
    }),
  );
});
test("exemplo parcial publicado contém somente Arce e preserva os campos não pesquisados", async () => {
  const source = await readFile(
    "public/dados/exemplo-estatisticas-arce.csv",
    "utf8",
  );
  const [row] = previewObservations(source, "pt-BR");
  assert.equal(row.error, null);
  assert.equal(row.id, "rivadavia-alex-arce");
  assert.equal(row.observation!.minutes, 2525);
  assert.equal(row.observation!.metrics.goals, 20);
  assert.equal(row.observation!.metrics.assists, 1);
  assert.equal(row.observation!.metrics.xg, null);
  assert.equal(
    row.observation!.source,
    "https://csir.com.ar/plantel/alex-arce",
  );
});
