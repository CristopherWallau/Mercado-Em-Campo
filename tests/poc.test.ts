import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialPoc,
  rankPoc,
  parsePoc,
  pocCases,
  pocProblems,
  pocSensitivity,
  pocChecks,
  recordPocRound,
  pocSummary,
  pocReport,
  emptyPocInput,
} from "../src/poc.ts";
const current = "inter-alerrandro",
  reserve = "inter-sanabria",
  carlos = "gremio-carlos-vinicius",
  vitor = "palmeiras-vitor-roque",
  lopez = "palmeiras-lopez";
function fixture() {
  const c = initialPoc();
  c.analyst = "Analista de teste";
  const values = {
    [current]: [6, 6, 6, null, null],
    [reserve]: [7, 7, 7, null, null],
    [carlos]: [8, 8, 7, 4, 1],
    [vitor]: [10, 10, 10, 25, 0],
    [lopez]: [10, 10, 10, 10, 0],
  };
  for (const [id, [tactical, quality, project, fee, extras]] of Object.entries(
    values,
  ))
    c.inputs[id] = {
      tactical,
      quality,
      project,
      fee,
      extras,
      note: "Dados sintéticos exclusivos dos testes; não são avaliações reais.",
      source: "",
    };
  return c;
}
test("estudo começa com cinco jogadores reais da mesma posição e nenhuma avaliação inventada", () => {
  const c = initialPoc();
  assert.equal(c.selected.length, 5);
  assert.ok(c.selected.includes(current));
  assert.deepEqual(c.inputs[carlos], emptyPocInput());
  assert.ok(pocProblems(c).length);
  assert.deepEqual(rankPoc(c).topIds, []);
  assert.equal(parsePoc(c).clubId, "inter");
});
test("score de decisão usa desembolso e orçamento, sem cotação de mercado ou preço fictício do catálogo", () => {
  const c = fixture();
  assert.deepEqual(pocProblems(c), []);
  const result = rankPoc(c);
  assert.deepEqual(result.topIds, [carlos]);
  const row = result.rows.find((r) => r.id === carlos)!;
  assert.equal(row.cost, 5);
  assert.ok(Math.abs(row.parts.affordability! - 20 / 3) < 1e-10);
  assert.ok(Math.abs(row.score! - 7.6333333333) < 1e-8);
  c.inputs[carlos].fee = null;
  assert.equal(rankPoc(c).rows.find((r) => r.id === carlos)!.score, null);
  assert.match(
    rankPoc(c).rows.find((r) => r.id === carlos)!.reasons[0],
    /Custo do estudo/,
  );
  assert.ok(pocProblems(c).length);
});
test("candidatos com nota alta não ultrapassam restrições; cenários mudam a recomendação coerentemente", () => {
  const c = fixture();
  const results = pocCases(c).map((s) => ({ id: s.id, ...rankPoc(s.config) }));
  assert.deepEqual(
    results.map((r) => r.topIds),
    [[carlos], [current], [vitor], [lopez], [carlos]],
  );
  const base = results[0];
  assert.ok(
    base.rows
      .find((r) => r.id === vitor)!
      .reasons.includes("Acima do orçamento"),
  );
  assert.ok(
    base.rows
      .find((r) => r.id === lopez)!
      .reasons.includes("Limite de estrangeiros"),
  );
  assert.ok(pocChecks(c).every((x) => x.pass));
});
test("orçamento zero admite opção de custo zero; taxa zero sem despesas conhecidas continua pendente", () => {
  const c = fixture();
  c.budget = 0;
  c.inputs[carlos].fee = 0;
  c.inputs[carlos].extras = 0;
  assert.deepEqual(rankPoc(c).topIds, [carlos]);
  c.inputs[carlos].extras = null;
  assert.equal(rankPoc(c).rows.find((r) => r.id === carlos)!.score, null);
  assert.deepEqual(rankPoc(c).topIds, [current]);
});
test("notas zero são válidas; fonte inválida, nota fora da escala e configuração inválida são rejeitadas", () => {
  const c = fixture();
  c.inputs[carlos].quality = 0;
  assert.equal(parsePoc(c).inputs[carlos].quality, 0);
  assert.notEqual(rankPoc(c).rows.find((r) => r.id === carlos)!.score, null);
  for (const mutate of [
    (x: typeof c) => (x.inputs[carlos].quality = 11),
    (x: typeof c) => (x.inputs[carlos].source = "javascript:alert(1)"),
    (x: typeof c) => (x.foreignLimit = 2.5),
    (x: typeof c) => (x.selected = [current, carlos, carlos]),
  ]) {
    const copy = fixture();
    mutate(copy);
    assert.throws(() => parsePoc(copy));
  }
  c.foreignLimit = 0;
  assert.ok(pocProblems(c).some((p) => p.includes("estrangeiros")));
});
test("pesos são normalizados; uma nota melhor e uma alternativa dominada não pioram a recomendação", () => {
  const c = fixture();
  const first = rankPoc(c);
  const doubled = {
    ...c,
    weights: Object.fromEntries(
      Object.entries(c.weights).map(([k, v]) => [k, v * 2]),
    ) as typeof c.weights,
  };
  assert.deepEqual(
    rankPoc(doubled).rows.map((r) => r.score),
    first.rows.map((r) => r.score),
  );
  c.inputs[carlos].tactical = 9;
  assert.ok(
    rankPoc(c).rows.find((r) => r.id === carlos)!.score! >
      first.rows.find((r) => r.id === carlos)!.score!,
  );
  c.selected.push("gremio-braithwaite");
  c.inputs["gremio-braithwaite"] = {
    tactical: 0,
    quality: 0,
    project: 0,
    fee: 100,
    extras: 0,
    note: "Fixture de alternativa dominada.",
    source: "",
  };
  assert.deepEqual(rankPoc(c).topIds, [carlos]);
});
test("empates são reportados e aceitam qualquer escolha no conjunto do topo", () => {
  const c = fixture();
  c.weights = { tactical: 100, quality: 0, affordability: 0, project: 0 };
  c.inputs[carlos].tactical = 6;
  c.inputs[reserve].tactical = 6;
  const top = rankPoc(c);
  assert.ok(top.topIds.includes(current));
  assert.ok(top.topIds.includes(carlos));
  assert.equal(top.rows[0].id, current);
  const choices = pocCases(c).map((s) => ({
    caseId: s.id,
    expectedId: rankPoc(s.config).topIds[0],
    reason: "Fixture: escolha entre alternativas empatadas.",
  }));
  const round = recordPocRound(c, "Avaliador de teste", choices, true);
  assert.equal(pocSummary(round).agreement, 5);
  assert.ok(pocSummary(round).ties > 0);
});
test("análise de sensibilidade preserva empates e não altera a configuração original", () => {
  const c = fixture();
  const before = structuredClone(c);
  const values = pocSensitivity(c);
  assert.equal(values.length, 8);
  assert.ok(values.every((v) => v.topIds.length > 0));
  assert.deepEqual(c, before);
});
test("rodada exige escolhas prévias, justificativa e outro avaliador e congela entradas e resultados", () => {
  const c = fixture();
  const choices = pocCases(c).map((s) => ({
    caseId: s.id,
    expectedId: rankPoc(s.config).topIds[0],
    reason: "Fixture sintética: resultado esperado pelas regras.",
  }));
  assert.throws(
    () => recordPocRound(c, c.analyst, choices, true),
    /outro integrante/,
  );
  assert.throws(() => recordPocRound(c, "Pessoa B", choices, false), /Declare/);
  assert.throws(
    () => recordPocRound(c, "Pessoa B", choices.slice(1), true),
    /Registre/,
  );
  const round = recordPocRound(c, "Pessoa B", choices, true);
  const report = pocReport(round);
  assert.equal(report.summary.agreement, 5);
  assert.equal(report.round.context.foreignCount, 3);
  assert.equal(
    report.round.cases[0].rows.find((r) => r.id === carlos)!.cost,
    5,
  );
  c.inputs[carlos].quality = 0;
  c.weights.tactical = 0;
  assert.equal(round.config.inputs[carlos].quality, 8);
  assert.equal(round.config.weights.tactical, 40);
  assert.deepEqual(round.cases[0].topIds, [carlos]);
  assert.ok(report.limitations.some((s) => s.includes("não prova")));
});
