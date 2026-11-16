import { test } from "node:test";
import assert from "node:assert/strict";
import { players } from "../src/data.ts";
import {
  initialState,
  parseState,
  acquisitionCost,
  findPlayer,
} from "../src/domain.ts";
import { todayInBrazil } from "../src/valuation.ts";
import {
  assessmentKey,
  planKey,
  contextualRecommendation,
} from "../src/recommendation.ts";
import {
  readDelimited,
  bulkNumber,
  previewBulk,
  applyBulk,
  referenceTemplate,
  applyAssessmentBatch,
} from "../src/bulk-import.ts";
import type { BulkDefaults } from "../src/bulk-import.ts";

const id = "gremio-carlos-vinicius";
const p = findPlayer(id);
const defaults: BulkDefaults = {
  provider: "Outro",
  currency: "BRL",
  asOf: todayInBrazil(),
  source: "https://example.org/test-only",
  conditions: "Dados sintéticos exclusivos dos testes.",
  rightsPct: 100,
  amountUnit: "millions",
  locale: "pt-BR",
  rateToBrl: "",
  fxDate: "",
  fxSource: "",
};
const options = {
  overwrite: false,
  simulateFromReference: false,
  extras: null,
};
const emptyScores = {
  tactical: null,
  need: null,
  opinion: null,
  project: null,
};

test("CSV e TSV preservam aspas, separadores, BOM, CRLF e conteúdo multilinha", () => {
  assert.deepEqual(
    readDelimited(
      '\uFEFFjogador;valor;condicoes\r\n"Carlos; Vinicius";20;"Texto ""citado""\ncontinua"\r\n',
    ),
    [
      ["jogador", "valor", "condicoes"],
      ["Carlos; Vinicius", "20", 'Texto "citado"\ncontinua'],
    ],
  );
  assert.deepEqual(readDelimited("name\tvalue\nCarlos Vinicius\t20"), [
    ["name", "value"],
    ["Carlos Vinicius", "20"],
  ]);
  assert.deepEqual(readDelimited('name,value\n"Carlos Vinicius","1,234.56"'), [
    ["name", "value"],
    ["Carlos Vinicius", "1,234.56"],
  ]);
  assert.throws(() => readDelimited('a;b\n"sem fechamento;2'), /aspas/i);
  assert.throws(() => readDelimited('a;b\n"a"x;2'), /aspas/i);
});
test("formato numérico e unidade são explícitos; moeda ou sufixo não é adivinhado", () => {
  assert.equal(bulkNumber("R$ 1.234.567,89", "pt-BR"), 1234567.89);
  assert.equal(bulkNumber("€ 1,234,567.89", "en-US"), 1234567.89);
  assert.equal(bulkNumber("0", "pt-BR"), 0);
  assert.equal(bulkNumber("", "pt-BR"), null);
  assert.throws(() => bulkNumber("20M", "pt-BR"), /Número/);
  assert.throws(() => bulkNumber("-2", "pt-BR"), /Número/);
  const [row] = previewBulk(
    `id;valor\n${id};20.000.000`,
    { ...defaults, amountUnit: "units" },
    initialState("inter"),
  );
  assert.equal(row.error, null);
  assert.equal(row.reference?.low, 20);
});
test("metadados comuns são aplicados uma vez e os dados da linha prevalecem", () => {
  const state = initialState("inter");
  const rows = previewBulk(
    "jogador;valor;fornecedor;data;fonte;condicoes\nCarlos Vinicius;20;;;;\nVitor Roque;30;TransferRoom;14/11/2026;https://example.org/other;Outra condição",
    defaults,
    state,
  );
  assert.equal(rows[0].error, null);
  assert.equal(rows[0].player?.id, id);
  assert.equal(rows[0].reference?.provider, "Outro");
  assert.equal(rows[1].error, null);
  assert.equal(rows[1].reference?.provider, "TransferRoom");
  assert.equal(rows[1].reference?.asOf, "2026-11-14");
  assert.equal(rows[1].reference?.source, "https://example.org/other");
  const next = applyBulk(state, rows, [2, 3], options);
  assert.equal(Object.keys(next.recommendation.references).length, 2);
  assert.equal(Object.keys(next.recommendation.plans).length, 0);
  assert.equal(acquisitionCost(next, p), acquisitionCost(state, p));
  assert.equal(next.budget, state.budget);
  assert.equal(next.recommendation.references[id].entry, "import");
  assert.deepEqual(parseState(JSON.parse(JSON.stringify(next))), next);
  assert.equal(Object.keys(state.recommendation.references).length, 0);
});
test("nomes ambíguos exigem clube, ID ou associação explícita, que é lembrada", () => {
  const state = initialState("inter");
  const ambiguous = previewBulk(
    "jogador;valor\nBruno Henrique;10",
    defaults,
    state,
  );
  assert.equal(ambiguous[0].player, null);
  assert.match(ambiguous[0].error!, /não associado/);
  const byClub = previewBulk(
    "jogador;clube;valor\nBruno Henrique;Internacional;10",
    defaults,
    state,
  );
  assert.equal(byClub[0].player?.clubId, "inter");
  assert.equal(byClub[0].error, null);
  const unknown = "jogador;valor\nCarlos A. Vinicius;20";
  assert.ok(previewBulk(unknown, defaults, state)[0].error);
  const mapped = previewBulk(unknown, defaults, state, { 2: id });
  const next = applyBulk(state, mapped, [2], options);
  assert.equal(
    next.recommendation.references[id].externalName,
    "Carlos A. Vinicius",
  );
  assert.equal(previewBulk(unknown, defaults, next)[0].player?.id, id);
  assert.equal(previewBulk(unknown, defaults, next, { 2: "" })[0].player, null);
});
test("linhas inválidas podem ser ignoradas; selecioná-las não altera parcialmente o cenário", () => {
  const state = initialState("inter");
  const rows = previewBulk(
    "jogador;valor\nCarlos Vinicius;20\nDesconhecido;99",
    defaults,
    state,
  );
  assert.throws(() => applyBulk(state, rows, [2, 3], options), /Linha 3/);
  assert.equal(Object.keys(state.recommendation.references).length, 0);
  assert.equal(
    Object.keys(applyBulk(state, rows, [2], options).recommendation.references)
      .length,
    1,
  );
  const duplicate = previewBulk(
    `id;valor\n${id};20\n${id};30`,
    defaults,
    state,
  );
  assert.throws(
    () => applyBulk(state, duplicate, [2, 3], options),
    /duas linhas/,
  );
});
test("importação rejeita datas, fontes, faixas, colunas e números malformados", () => {
  const state = initialState("inter");
  for (const [csv, changes] of [
    [`id;valor\n${id};20`, { source: "" }],
    [`id;valor\n${id};20`, { source: "javascript:alert(1)" }],
    [`id;valor\n${id};20`, { asOf: "2026-02-30" }],
    [`id;valor_min;valor_max\n${id};30;20`, {}],
    [`id;valor\n${id};20;30`, {}],
  ] as [string, Partial<BulkDefaults>][]) {
    assert.ok(previewBulk(csv, { ...defaults, ...changes }, state)[0].error);
  }
  assert.throws(
    () => previewBulk(`id;valor;value\n${id};20;30`, defaults, state),
    /duas colunas/,
  );
});
test("registros existentes exigem substituição explícita", () => {
  const state = initialState("inter");
  const csv = `id;valor\n${id};20`;
  const saved = applyBulk(
    state,
    previewBulk(csv, defaults, state),
    [2],
    options,
  );
  const rows = previewBulk(`id;valor\n${id};25`, defaults, saved);
  assert.equal(rows[0].existing, true);
  assert.throws(() => applyBulk(saved, rows, [2], options), /Autorize/);
  const next = applyBulk(saved, rows, [2], { ...options, overwrite: true });
  assert.equal(next.recommendation.references[id].low, 25);
  assert.equal(saved.recommendation.references[id].low, 20);
});
test("custos vazios não viram zero e atualização parcial preserva dados conhecidos", () => {
  const state = initialState("inter");
  const rows = previewBulk(
    `id;taxa;despesas;salario_mil\n${id};10;;`,
    defaults,
    state,
  );
  const next = applyBulk(state, rows, [2], options);
  const key = planKey(state, id);
  assert.equal(next.recommendation.plans[key].upfrontExtras, null);
  assert.equal(next.recommendation.plans[key].monthlyWageThousands, null);
  assert.equal(next.recommendation.plans[key].source, "");
  const update = previewBulk(
    `id;taxa;despesas;salario_mil\n${id};;0;300`,
    defaults,
    next,
  );
  const updated = applyBulk(next, update, [2], { ...options, overwrite: true });
  assert.equal(updated.recommendation.plans[key].transferFee, 10);
  assert.equal(updated.recommendation.plans[key].upfrontExtras, 0);
  assert.equal(updated.recommendation.plans[key].monthlyWageThousands, 300);
});
test("hipótese pela referência é opcional e exige extras explícitos, direitos e conversão", () => {
  const state = initialState("inter");
  const rows = previewBulk(
    `id;valor_min;valor_max\n${id};10;20`,
    defaults,
    state,
  );
  assert.throws(
    () =>
      applyBulk(state, rows, [2], { ...options, simulateFromReference: true }),
    /despesas/,
  );
  const next = applyBulk(state, rows, [2], {
    ...options,
    simulateFromReference: true,
    extras: 0,
  });
  const plan = next.recommendation.plans[planKey(state, id)];
  assert.equal(plan.transferFee, 15);
  assert.equal(plan.upfrontExtras, 0);
  assert.equal(plan.monthlyWageThousands, null);
  assert.equal(plan.source, "");
  assert.match(plan.note, /HIPÓTESE DE SIMULAÇÃO/);
  const partial = previewBulk(
    `id;valor\n${id};20`,
    { ...defaults, rightsPct: 50 },
    state,
  );
  assert.throws(
    () =>
      applyBulk(state, partial, [2], {
        ...options,
        simulateFromReference: true,
        extras: 0,
      }),
    /100%/,
  );
  const euro = previewBulk(
    `id;valor\n${id};2`,
    { ...defaults, currency: "EUR" },
    state,
  );
  assert.equal(euro[0].error, null);
  assert.throws(
    () =>
      applyBulk(state, euro, [2], {
        ...options,
        simulateFromReference: true,
        extras: 0,
      }),
    /Conversão/i,
  );
  const fx = previewBulk(
    `id;valor\n${id};2`,
    {
      ...defaults,
      currency: "EUR",
      rateToBrl: "6,20",
      fxDate: defaults.asOf,
      fxSource: "https://example.org/fx",
    },
    state,
  );
  const converted = applyBulk(state, fx, [2], {
    ...options,
    simulateFromReference: true,
    extras: 0,
  });
  assert.equal(
    converted.recommendation.plans[planKey(state, id)].transferFee,
    12.4,
  );
  const stale = previewBulk(
    `id;valor\n${id};20`,
    { ...defaults, asOf: "2020-01-01" },
    state,
  );
  assert.throws(
    () =>
      applyBulk(state, stale, [2], {
        ...options,
        simulateFromReference: true,
        extras: 0,
      }),
    /referência|vencid/i,
  );
});
test("modelo contém IDs e nomes do catálogo sem inventar valores", () => {
  const real = players.filter((p) => p.real);
  const csv = readDelimited(referenceTemplate(real));
  assert.deepEqual(csv[0], ["id", "jogador", "clube", "valor"]);
  assert.equal(csv.length, real.length + 1);
  assert.ok(csv.slice(1).every((row) => row[0] && row[1] && row[3] === ""));
});
test("avaliação em tabela preserva zero, separa contextos e atualiza pesos só no modo escolhido", () => {
  const state = initialState("inter");
  const full = applyAssessmentBatch(
    state,
    "st",
    [{ id, scores: { ...emptyScores, opinion: 0 } }],
    "full",
    "Justificativa de teste.",
    "",
  );
  assert.deepEqual(
    full.recommendation.policy.weights,
    state.recommendation.policy.weights,
  );
  assert.equal(
    full.recommendation.assessments[assessmentKey(state, "st", id)].opinion,
    0,
  );
  assert.equal(contextualRecommendation(full, "st", p).score, null);
  const quick = applyAssessmentBatch(
    state,
    "st",
    [{ id, scores: { ...emptyScores, opinion: 8 } }],
    "opinion",
    "Justificativa de teste.",
    "",
  );
  assert.equal(contextualRecommendation(quick, "st", p).score, 8);
  assert.equal(quick.recommendation.policy.weights.opinion, 100);
  assert.equal(quick.recommendation.policy.weights.financial, 0);
  const combined = applyAssessmentBatch(
    state,
    "st",
    [{ id, scores: { ...emptyScores, opinion: 8 } }],
    "opinion-financial",
    "Justificativa de teste.",
    "",
  );
  assert.equal(combined.recommendation.policy.weights.financial, 30);
  assert.equal(contextualRecommendation(combined, "st", p).score, null);
  const changed = { ...quick, formation: "4-4-2" as const };
  assert.equal(contextualRecommendation(changed, "st", p).score, null);
  assert.equal(Object.keys(state.recommendation.assessments).length, 0);
});
test("avaliação em lote exige nota, justificativa, posição e intervalo válidos", () => {
  const state = initialState("inter");
  for (const [slot, scores, note] of [
    ["st", emptyScores, "Justificativa"],
    ["st", { ...emptyScores, opinion: 11 }, "Justificativa"],
    ["st", { ...emptyScores, opinion: 8 }, ""],
    ["gk", { ...emptyScores, opinion: 8 }, "Justificativa"],
  ] as const)
    assert.throws(() =>
      applyAssessmentBatch(state, slot, [{ id, scores }], "opinion", note, ""),
    );
  assert.equal(Object.keys(state.recommendation.assessments).length, 0);
});
