import { test } from "node:test";
import { todayInBrazil } from "../src/valuation.ts";
import {
  availabilityDecision,
  parseAvailability,
} from "../src/poc-availability.ts";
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
  pocCandidates,
  pocPlayers,
  initialPocStudy,
  pocBase,
  pocForeignCount,
  applyPocUserFee,
  pocSportWeights,
  POC_METHOD,
} from "../src/poc.ts";
import { pocStudies } from "../src/poc-studies.ts";
import { pocRoles, pocRole } from "../src/poc-roles.ts";
import { initialState } from "../src/domain.ts";
function studyFixture(id: (typeof pocStudies)[number]["id"]) {
  const c = initialPocStudy(id);
  c.analyst = "Analista de teste";
  for (const id of c.selected)
    c.inputs[id] = {
      ...c.inputs[id],
      tactical: 7,
      quality: 7,
      project: 7,
      fee: 4,
      extras: 1,
      note: "Dados sintéticos exclusivos dos testes; não são notas nem custos reais.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese sintética de teste, não confirmação de disponibilidade.",
      },
    };
  return c;
}
function arceReportFixture() {
  const c = studyFixture("attack");
  c.budget = 20;
  c.weights = { tactical: 20, quality: 40, affordability: 30, project: 10 };
  const data = {
    "inter-alerrandro": [8, 6, 6.8, null, null],
    "inter-sanabria": [5.5, 5, 6, null, null],
    "rivadavia-alex-arce": [8.5, 8.5, 7, 30, 3.5],
    "corinthians-pedro-raul": [7.5, 6, 6, 0, 3],
    "crb-mikael": [6.5, 6, 6, 11.6, 2],
  };
  for (const [id, [tactical, quality, project, fee, extras]] of Object.entries(
    data,
  ))
    Object.assign(c.inputs[id], { tactical, quality, project, fee, extras });
  return c;
}
test("regressão do relatório: Arce supera Alerrandro quando cabe no orçamento e há vaga de estrangeiro", () => {
  const c = arceReportFixture();
  const cases = pocCases(c).map((s) => ({ id: s.id, ...rankPoc(s.config) }));
  assert.deepEqual(
    cases.map((s) => s.topIds),
    [
      ["inter-alerrandro"],
      ["inter-alerrandro"],
      ["inter-alerrandro"],
      ["inter-alerrandro"],
      ["inter-alerrandro"],
      ["rivadavia-alex-arce"],
    ],
  );
  const combined = cases.find((s) => s.id === "budget-foreign")!;
  assert.ok(
    Math.abs(
      combined.rows.find((r) => r.id === "rivadavia-alex-arce")!.score! -
        580 / 70,
    ) < 1e-10,
  );
  assert.ok(
    Math.abs(
      combined.rows.find((r) => r.id === "inter-alerrandro")!.score! - 468 / 70,
    ) < 1e-10,
  );
  assert.deepEqual(
    combined.rows.find((r) => r.id === "rivadavia-alex-arce")!.reasons,
    [],
  );
  assert.ok(
    cases
      .find((s) => s.id === "budget")!
      .rows.find((r) => r.id === "rivadavia-alex-arce")!
      .reasons.includes("Limite de estrangeiros"),
  );
  assert.equal(parsePoc(c).weights.affordability, 0);
  assert.deepEqual(pocSportWeights(c), {
    tactical: 2 / 7,
    quality: 4 / 7,
    project: 1 / 7,
  });
});
test("jogador esportivamente superior vence custando até todo o orçamento; custo não modifica a nota", () => {
  const c = arceReportFixture();
  c.foreignLimit = 4;
  c.budget = 40;
  const candidate = c.inputs["rivadavia-alex-arce"];
  const scores = [];
  for (const cost of [0, 10, 33.5, 40]) {
    candidate.fee = cost;
    candidate.extras = 0;
    const r = rankPoc(c);
    assert.deepEqual(r.topIds, ["rivadavia-alex-arce"]);
    scores.push(r.rows.find((r) => r.id === "rivadavia-alex-arce")!.score);
  }
  assert.ok(scores.every((score) => score === scores[0]));
  candidate.fee = 40.00000001;
  assert.ok(!rankPoc(c).topIds.includes("rivadavia-alex-arce"));
  candidate.fee = 40;
  candidate.availability!.status = "unavailable";
  candidate.availability!.source = "https://example.org/test-only";
  assert.ok(!rankPoc(c).topIds.includes("rivadavia-alex-arce"));
});
test("custo não desempata a recomendação esportiva e o peso legado não gera nota sozinho", () => {
  const c = arceReportFixture();
  c.foreignLimit = 4;
  c.budget = 40;
  const input = c.inputs["rivadavia-alex-arce"];
  Object.assign(input, {
    tactical: 8,
    quality: 6,
    project: 6.8,
    fee: 40,
    extras: 0,
  });
  const tied = rankPoc(c).topIds;
  assert.ok(tied.includes("inter-alerrandro"));
  assert.ok(tied.includes("rivadavia-alex-arce"));
  c.weights = { tactical: 0, quality: 0, project: 0, affordability: 100 };
  assert.deepEqual(rankPoc(c).topIds, []);
  assert.ok(pocProblems(c).some((p) => p.includes("critério esportivo")));
});
test("relatório v4 mantém notas e método originais ao exportar após a revisão esportiva", () => {
  const c = arceReportFixture();
  const round = recordPocRound(
    c,
    "Avaliador sintético",
    pocCases(c).map((s) => ({
      caseId: s.id,
      expectedId: "inter-alerrandro",
      reason: "Fixture de rodada legada.",
    })),
    true,
  );
  round.method = "inter-tres-grupos-v4";
  delete round.scoring;
  round.config.weights.affordability = 30;
  const row = round.cases
    .find((s) => s.id === "budget-foreign")!
    .rows.find((r) => r.id === "inter-alerrandro")!;
  row.score = 7.68;
  row.parts.affordability = 10;
  const before = JSON.stringify(round);
  const exported = pocReport(round);
  assert.equal(exported.method, "inter-tres-grupos-v4");
  assert.equal(JSON.stringify(round), before);
  assert.equal(exported.round.scoring, undefined);
  assert.equal(row.score, 7.68);
});
test("os três grupos têm exatamente os cinco nomes solicitados e não alteram o elenco principal", () => {
  const expected = {
    attack: ["Sanabria", "Alex Arce", "Pedro Raul", "Alerrandro", "Mikael"],
    midfield: [
      "Eric Ramires",
      "Bruno Henrique",
      "Crystopher",
      "Thiago Maia",
      "Agustín Almendra",
    ],
    defense: ["Messias", "João Basso", "Maripán", "Lyanco", "João Marcelo"],
  };
  const original = JSON.stringify(initialState("inter"));
  for (const s of pocStudies) {
    const c = initialPocStudy(s.id);
    assert.deepEqual(
      pocCandidates(c).map((p) => p.name),
      expected[s.id],
    );
    assert.equal(parsePoc(c).studyId, s.id);
    assert.deepEqual(rankPoc(c).topIds, []);
    assert.ok(pocProblems(c).length > 0);
    assert.equal(c.selected.length, 5);
    assert.throws(
      () => parsePoc({ ...c, selected: c.selected.slice(1) }),
      /parâmetros/,
    );
  }
  assert.equal(JSON.stringify(initialState("inter")), original);
  assert.equal(
    pocBase(initialPocStudy("midfield")).lineup.dm,
    "inter-thiago-maia",
  );
  assert.equal(pocForeignCount(pocBase(initialPocStudy("midfield"))), 3);
  assert.equal(
    pocPlayers.find((p) => p.id === "cerro-agustin-almendra")!.club,
    "Cerro Porteño",
  );
});
test("a reserva de Thiago Maia é escolhida entre os outros quatro, mesmo se a referência tem a maior nota", () => {
  const c = studyFixture("midfield");
  c.inputs["inter-thiago-maia"].tactical =
    c.inputs["inter-thiago-maia"].quality =
    c.inputs["inter-thiago-maia"].project =
      10;
  const ranked = rankPoc(c);
  assert.ok(!ranked.topIds.includes("inter-thiago-maia"));
  assert.ok(ranked.topIds.includes("inter-bruno-henrique"));
  assert.equal(
    ranked.rows.find((r) => r.id === "inter-bruno-henrique")!.cost,
    0,
  );
  assert.match(
    ranked.rows.find((r) => r.id === "inter-thiago-maia")!.reasons.join(),
    /referência/,
  );
  const choices = pocCases(c).map((s) => ({
    caseId: s.id,
    expectedId: "inter-bruno-henrique",
    reason: "Fixture sintética.",
  }));
  const report = pocReport(recordPocRound(c, "Outro avaliador", choices, true));
  assert.equal(report.method, POC_METHOD);
  assert.equal(report.round.study!.referenceOnly, true);
  assert.equal(
    report.round.context.lineup.some((p) => p.id === "inter-thiago-maia"),
    true,
  );
  assert.ok(report.round.checks.every((t) => t.pass));
  assert.throws(
    () =>
      recordPocRound(
        c,
        "Outro avaliador",
        choices.map((s) => ({ ...s, expectedId: "inter-thiago-maia" })),
        true,
      ),
    /Registre escolha/,
  );
});
test("Mercado é referência de saída, não opção de permanência; Maripán pertence ao Inter e não exige taxa", () => {
  const c = studyFixture("defense");
  const own = c.inputs["inter-maripan"];
  own.fee = own.extras = null;
  own.availability = undefined;
  const results = pocCases(c).map((s) => rankPoc(s.config));
  for (const r of results) {
    assert.equal(r.rows.length, 5);
    assert.ok(!r.rows.some((p) => p.id === "inter-gabriel-mercado"));
    assert.equal(r.rows.find((p) => p.id === "inter-maripan")!.owned, true);
    assert.equal(r.rows.find((p) => p.id === "inter-maripan")!.cost, 0);
  }
  assert.deepEqual(results[1].topIds, ["inter-maripan"]);
  assert.deepEqual(pocProblems(c), []);
  const round = recordPocRound(
    c,
    "Outro avaliador",
    pocCases(c).map((s) => ({
      caseId: s.id,
      expectedId: "inter-maripan",
      reason: "Fixture sintética.",
    })),
    true,
  );
  assert.equal(round.study!.retiring, true);
  assert.equal(round.study!.targetId, "inter-gabriel-mercado");
  assert.equal(round.context.slot, "cb2");
});
test("a taxa de Arce usa câmbio explícito, conserva sua origem e nunca libera despesas, estrangeiros ou disponibilidade", () => {
  const original = initialPocStudy("attack");
  assert.throws(
    () => applyPocUserFee(original, "rivadavia-alex-arce"),
    /câmbio positivo/,
  );
  original.eurBrl = 6;
  const applied = applyPocUserFee(original, "rivadavia-alex-arce");
  const input = applied.inputs["rivadavia-alex-arce"];
  assert.equal(input.fee, 33.6);
  assert.equal(input.extras, null);
  assert.equal(input.quality, null);
  assert.equal(input.availability!.status, "unknown");
  assert.equal(original.inputs["rivadavia-alex-arce"].fee, null);
  assert.equal(
    parsePoc(applied).inputs["rivadavia-alex-arce"].feeBasis!.eurBrl,
    6,
  );
  applied.eurBrl = 5;
  assert.equal(applied.inputs["rivadavia-alex-arce"].feeBasis!.eurBrl, 6);
  assert.equal(
    applyPocUserFee(applied, "rivadavia-alex-arce").inputs[
      "rivadavia-alex-arce"
    ].fee,
    28,
  );
  const c = studyFixture("attack");
  c.eurBrl = 6;
  const priced = applyPocUserFee(c, "rivadavia-alex-arce");
  const blocked = rankPoc(priced).rows.find(
    (r) => r.id === "rivadavia-alex-arce",
  )!;
  assert.ok(blocked.reasons.includes("Acima do orçamento"));
  assert.ok(blocked.reasons.includes("Limite de estrangeiros"));
  priced.budget = 40;
  priced.foreignLimit = 4;
  assert.deepEqual(
    rankPoc(priced).rows.find((r) => r.id === "rivadavia-alex-arce")!.reasons,
    [],
  );
  priced.inputs["rivadavia-alex-arce"].fee = 1;
  assert.throws(() => parsePoc(priced), /conversão/);
});

const current = "inter-alerrandro",
  reserve = "inter-sanabria",
  carlos = "gremio-carlos-vinicius",
  vitor = "palmeiras-vitor-roque",
  lopez = "palmeiras-lopez";
function fixture() {
  const c = initialPoc();
  c.selected = [current, reserve, carlos, vitor, lopez];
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
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese sintética de negociabilidade para testar o algoritmo.",
      },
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
test("cada posição começa com cinco candidatos compatíveis, titular obrigatório e sem outros titulares escalados", () => {
  for (const role of pocRoles) {
    const c = initialPoc("inter", role.id);
    const base = initialState("inter");
    assert.equal(c.selected.length, 5, role.label);
    assert.ok(c.selected.includes(base.lineup[role.id]!));
    assert.ok(
      c.selected.every((id) => pocCandidates(c).some((p) => p.id === id)),
    );
    assert.ok(
      c.selected.every(
        (id) =>
          id === base.lineup[role.id] ||
          !Object.values(base.lineup).includes(id),
      ),
    );
    assert.equal(parsePoc(c).slotId, role.id);
    assert.deepEqual(rankPoc(c).topIds, []);
  }
  const c = initialPoc("inter", "cb1");
  c.selected[1] = current;
  assert.throws(() => parsePoc(c), /parâmetros/);
  assert.throws(
    () => parsePoc({ ...initialPoc(), slotId: "inexistente" }),
    /parâmetros/,
  );
});
test("o rascunho antigo de centroavantes migra sem perder seleção, avaliações ou a vaga original", () => {
  const old = fixture();
  delete old.slotId;
  for (const p of pocPlayers) if (p.position !== "CA") delete old.inputs[p.id];
  const migrated = parsePoc(old);
  assert.equal(migrated.slotId, "st");
  assert.deepEqual(migrated.selected, old.selected);
  assert.equal(migrated.inputs[carlos].quality, 8);
  assert.equal(migrated.inputs[carlos].fee, 4);
  assert.equal(migrated.inputs["crb-crystopher"].quality, null);
  assert.equal(
    migrated.inputs["cuiaba-joao-basso"].availability!.status,
    "unknown",
  );
});
test("zagueiro pesquisado só concorre após revisão e o relatório congela função, vaga e evidências corretas", () => {
  const c = initialPoc("inter", "cb1");
  c.analyst = "Pessoa A sintética";
  for (const id of c.selected)
    c.inputs[id] = {
      ...c.inputs[id],
      tactical: 5,
      quality: 5,
      project: 5,
      fee: 4,
      extras: 1,
      note: "Fixture sintética; não constitui avaliação real nem preço de mercado.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese exclusiva do teste de software.",
      },
    };
  const target = "cuiaba-joao-basso";
  c.inputs[target].tactical =
    c.inputs[target].quality =
    c.inputs[target].project =
      10;
  c.inputs[target].availability!.status = "unknown";
  assert.ok(!rankPoc(c).topIds.includes(target));
  c.inputs[target].availability!.status = "hypothesis";
  assert.deepEqual(pocProblems(c), []);
  assert.deepEqual(rankPoc(c).topIds, [target]);
  assert.equal(
    rankPoc(c).rows.find((r) => r.current)!.id,
    initialState("inter").lineup.cb1,
  );
  const round = recordPocRound(
    c,
    "Pessoa B sintética",
    pocCases(c).map((s) => ({
      caseId: s.id,
      expectedId: c.selected[0],
      reason: "Fixture sintética.",
    })),
    true,
  );
  assert.equal(round.method, POC_METHOD);
  assert.equal(round.context.slot, "cb1");
  assert.equal(round.context.role!.position, "ZAG");
  assert.match(round.context.role!.metrics, /Duelos aéreos/);
  assert.equal(round.prospectEvidence!.length, 1);
  assert.equal(round.prospectEvidence![0].player.id, target);
  assert.equal(round.config.selected.includes(current), false);
  const snapshot = JSON.stringify(round);
  c.inputs[target].quality = 0;
  assert.equal(JSON.stringify(round), snapshot);
});
test("a vaga de um estrangeiro permite sua substituição por brasileiro, sem manter um titular acima do limite", () => {
  const c = initialPoc("inter", "lb");
  const base = initialState("inter");
  const starter = base.lineup.lb!;
  assert.equal(pocPlayers.find((p) => p.id === starter)!.country, "AR");
  c.foreignLimit = 2;
  c.analyst = "Fixture";
  for (const id of c.selected)
    c.inputs[id] = {
      ...c.inputs[id],
      tactical: 8,
      quality: 8,
      project: 8,
      fee: 2,
      extras: 1,
      note: "Dados sintéticos exclusivos do teste.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese de teste.",
      },
    };
  const result = rankPoc(c);
  assert.ok(
    result.rows
      .find((r) => r.id === starter)!
      .reasons.includes("Limite de estrangeiros"),
  );
  assert.ok(!result.topIds.includes(starter));
  assert.ok(result.topIds.length > 0);
  assert.ok(
    result.topIds.every(
      (id) => pocPlayers.find((p) => p.id === id)!.country === "BR",
    ),
  );
  assert.equal(pocRole(c).position, "LE");
  assert.ok(pocChecks(c).every((check) => check.pass));
});
test("negociação noticiada e indisponibilidade excluem um candidato mesmo com nota alta, custo zero e orçamento maior", () => {
  const c = fixture();
  c.inputs[carlos].availability = {
    status: "negotiating",
    checkedOn: todayInBrazil(),
    source: "https://example.org/test-only",
    note: "Negociação noticiada; bloqueio conservador sintético de teste.",
  };
  c.inputs[carlos].tactical = 10;
  c.inputs[carlos].quality = 10;
  c.inputs[carlos].project = 10;
  c.inputs[carlos].fee = 0;
  c.inputs[carlos].extras = 0;
  for (const s of pocCases(c)) {
    const result = rankPoc(s.config);
    assert.ok(!result.topIds.includes(carlos));
    assert.match(
      result.rows.find((r) => r.id === carlos)!.reasons[0],
      /negociação/,
    );
  }
  c.inputs[carlos].availability.status = "unavailable";
  assert.ok(!rankPoc(c).topIds.includes(carlos));
  assert.match(
    rankPoc(c).rows.find((r) => r.id === carlos)!.reasons[0],
    /Indisponível/,
  );
  c.inputs[carlos].fee = null;
  c.inputs[carlos].extras = null;
  c.inputs[carlos].note = "";
  c.inputs[carlos].tactical = null;
  c.inputs[carlos].quality = null;
  c.inputs[carlos].project = null;
  assert.deepEqual(pocProblems(c), []);
  assert.ok(pocChecks(c).every((check) => check.pass));
});
test("rascunho antigo preserva notas e custos e recebe situação pendente ou alerta de negociação sem presumir transferência", () => {
  const old = fixture();
  delete old.inputs[carlos].availability;
  delete old.inputs[vitor].availability;
  const upgraded = parsePoc(JSON.parse(JSON.stringify(old)));
  assert.equal(upgraded.inputs[carlos].quality, 8);
  assert.equal(upgraded.inputs[carlos].fee, 4);
  assert.equal(upgraded.inputs[carlos].availability!.status, "negotiating");
  assert.equal(upgraded.inputs[vitor].availability!.status, "unknown");
  assert.ok(pocProblems(upgraded).some((p) => p.includes("disponibilidade")));
  assert.ok(!rankPoc(upgraded).topIds.includes(carlos));
  assert.equal(upgraded.clubId, "inter");
});
test("disponibilidade exige data, justificativa e fonte do bloqueio e expira após trinta dias", () => {
  const base = {
    status: "negotiating" as const,
    checkedOn: "2026-11-17",
    source: "https://example.org/test-only",
    note: "Fixture de revisão.",
  };
  assert.deepEqual(availabilityDecision(base, false, "2026-11-17").pending, []);
  assert.ok(
    availabilityDecision(
      { ...base, source: "" },
      false,
      "2026-11-17",
    ).pending.some((p) => p.includes("fonte")),
  );
  assert.ok(
    availabilityDecision({ ...base, note: "" }, false, "2026-11-17").pending
      .length,
  );
  assert.ok(
    availabilityDecision(base, false, "2026-11-16").pending.some((p) =>
      p.includes("futura"),
    ),
  );
  assert.ok(
    availabilityDecision(base, false, "2026-12-18").pending.some((p) =>
      p.includes("30 dias"),
    ),
  );
  assert.equal(availabilityDecision(base, true, "2026-12-18").blocked, false);
  assert.throws(() =>
    parseAvailability({ ...base, source: "javascript:alert(1)" }, carlos),
  );
  assert.throws(() =>
    parseAvailability({ ...base, checkedOn: "2026-02-30" }, carlos),
  );
});
test("exportação preserva a versão original de uma rodada anterior à regra de disponibilidade", () => {
  const c = fixture();
  const round = recordPocRound(
    c,
    "Pessoa B",
    pocCases(c).map((s) => ({
      caseId: s.id,
      expectedId: rankPoc(s.config).topIds[0],
      reason: "Fixture de expectativa prévia.",
    })),
    true,
  );
  round.method = "centroavantes-decisao-v1";
  const before = JSON.stringify(round);
  const report = pocReport(round);
  assert.equal(report.method, "centroavantes-decisao-v1");
  assert.equal(JSON.stringify(round), before);
});

test("estudo começa com cinco jogadores reais da mesma posição e nenhuma avaliação inventada", () => {
  const c = initialPoc();
  assert.equal(c.selected.length, 5);
  assert.ok(c.selected.includes(current));
  assert.ok(c.selected.includes("crb-mikael"));
  assert.ok(c.selected.includes("sport-perotti"));
  assert.equal(c.budget, 15);
  assert.deepEqual(
    { ...c.inputs[carlos], availability: undefined },
    { ...emptyPocInput(), availability: undefined },
  );
  assert.equal(c.inputs[carlos].availability?.status, "negotiating");
  assert.ok(pocProblems(c).length);
  assert.deepEqual(rankPoc(c).topIds, []);
  assert.equal(parsePoc(c).clubId, "inter");
});

test("candidatos da Série B ampliam apenas a PoC e não trazem preço ou notas inventados", async () => {
  const { players } = await import("../src/data.ts");
  const { pocProspects } = await import("../src/poc-prospects.ts");
  const c = initialPoc();
  for (const prospect of pocProspects) {
    assert.ok(!players.some((p) => p.id === prospect.player.id));
    assert.equal(c.inputs[prospect.player.id].fee, null);
    assert.equal(c.inputs[prospect.player.id].quality, null);
    assert.equal(c.inputs[prospect.player.id].availability!.status, "unknown");
    if (prospect.statsSource) assert.ok(new URL(prospect.statsSource));
    assert.ok(new URL(prospect.contractSource));
  }
  assert.equal(pocProspects[0].historicalFeeBrlMillions, 11.6);
  assert.equal(pocProspects[0].financialPublishedOn, "2026-07-28");
  assert.equal(pocProspects[1].historicalFeeBrlMillions, null);
});
test("rascunho anterior ganha campos vazios dos novos prospectos sem perder o grupo nem as avaliações", () => {
  const c = fixture();
  delete c.inputs["crb-mikael"];
  delete c.inputs["sport-perotti"];
  const parsed = parsePoc(JSON.parse(JSON.stringify(c)));
  assert.deepEqual(parsed.selected, c.selected);
  assert.equal(parsed.inputs[carlos].quality, 8);
  assert.equal(parsed.inputs[carlos].fee, 4);
  assert.equal(parsed.inputs["crb-mikael"].quality, null);
  assert.equal(parsed.inputs["sport-perotti"].fee, null);
});
test("prospecto brasileiro pode competir no orçamento original com custo explicitamente hipotético e documentação", () => {
  const c = fixture();
  c.selected = [current, reserve, carlos, "crb-mikael", "sport-perotti"];
  for (const id of ["crb-mikael", "sport-perotti"])
    c.inputs[id] = {
      tactical: 8,
      quality: 8,
      project: 7,
      fee: 6,
      extras: 1,
      note: "Fixture de avaliação; não é cotação nem nota real.",
      source: "",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese sintética de negociabilidade.",
      },
    };
  const result = rankPoc(c);
  assert.deepEqual(result.rows.find((r) => r.id === "crb-mikael")!.reasons, []);
  assert.equal(result.rows.find((r) => r.id === "crb-mikael")!.cost, 7);
  assert.equal(c.budget, 15);
  assert.deepEqual(pocProblems(c), []);
  const round = recordPocRound(
    c,
    "Pessoa B",
    pocCases(c).map((s) => ({
      caseId: s.id,
      expectedId: rankPoc(s.config).topIds[0],
      reason: "Fixture de escolha prévia.",
    })),
    true,
  );
  assert.equal(round.prospectEvidence!.length, 2);
  const snapshot = JSON.stringify(round.prospectEvidence);
  c.inputs["crb-mikael"].fee = 10;
  assert.equal(JSON.stringify(round.prospectEvidence), snapshot);
});
test("nota esportiva usa só avaliações, enquanto custo conhecido e orçamento continuam obrigatórios para viabilidade", () => {
  const c = fixture();
  assert.deepEqual(pocProblems(c), []);
  const result = rankPoc(c);
  assert.deepEqual(result.topIds, [carlos]);
  const row = result.rows.find((r) => r.id === carlos)!;
  assert.equal(row.cost, 5);
  assert.equal(row.parts.affordability, null);
  assert.ok(Math.abs(row.score! - 7.875) < 1e-8);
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
    availability: {
      status: "hypothesis",
      checkedOn: todayInBrazil(),
      source: "",
      note: "Hipótese sintética de teste.",
    },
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
  assert.equal(values.length, 6);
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
