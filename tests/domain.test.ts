import { test } from "node:test";
import assert from "node:assert/strict";
import {
  eligibility,
  findPlayer,
  foreignCount,
  initialState,
  ownValue,
  parseState,
  playerScore,
  recommendations,
  safeSource,
  transferPlayer,
  acquisitionCost,
  arrangeFormation,
  clearLineup,
  currentPlayers,
  swapSlots,
} from "../src/domain.ts";
import { formations, getSlots, compatible } from "../src/formations.ts";

test("pódio bloqueia estrangeiro, mesmo com nota superior e custo menor", () => {
  // O elenco de demonstração já tem 3 estrangeiros: limite 3 = sem vaga.
  const state = { ...initialState(), foreignLimit: 3 };
  const ranked = recommendations(state, "st");
  assert.equal(ranked[0].player.id, "p12");
  assert.deepEqual(ranked.find((r) => r.player.id === "p13")?.reasons, [
    "Limite de estrangeiros",
  ]);
  assert.ok(ranked.some((r) => r.current && r.player.id === "p10"));
});
test("com orçamento zero, recomenda manter o titular sem custo", () => {
  const state = { ...initialState(), budget: 0 };
  const ranked = recommendations(state, "st");
  assert.equal(ranked[0].current, true);
  assert.equal(ranked.filter((r) => !r.reasons.length).length, 1);
  assert.throws(() => transferPlayer(state, "st", "p12"), /orçamento/);
});
test("contratar estrangeiro ocupa vaga no elenco, mesmo trocando outro estrangeiro", () => {
  const full = { ...initialState(), foreignLimit: 3 };
  assert.deepEqual(eligibility(full, "lw", findPlayer("p26")), [
    "Limite de estrangeiros",
  ]);
  const state = { ...initialState(), foreignLimit: 4 };
  assert.deepEqual(eligibility(state, "lw", findPlayer("p26")), []);
  const next = transferPlayer(state, "lw", "p26");
  assert.equal(foreignCount(next), 4);
  assert.equal(next.budget, 6);
});
test("aumentar o limite libera a melhor alternativa estrangeira", () => {
  const state = { ...initialState(), foreignLimit: 4 };
  assert.equal(recommendations(state, "st")[0].player.id, "p13");
});
test("troca atualiza saldo e elenco sem gerar receita de venda", () => {
  const state = initialState();
  const next = transferPlayer(state, "st", "p12");
  assert.equal(next.budget, 3);
  assert.equal(next.lineup.st, "p12");
  assert.equal(next.transfers[0].outId, "p10");
  assert.equal(next.transfers[0].fee, 12);
  assert.equal(state.lineup.st, "p10");
  assert.equal(state.budget, 15);
  assert.ok(recommendations(next, "st").some((r) => r.player.id === "p10"));
});
test("aceita custo igual ao orçamento e impede saldo negativo", () => {
  assert.equal(
    transferPlayer({ ...initialState(), budget: 12 }, "st", "p12").budget,
    0,
  );
  assert.throws(
    () => transferPlayer({ ...initialState(), budget: 11.99 }, "st", "p12"),
    /orçamento/,
  );
});
test("impede posição incompatível, atleta duplicado e trocar pelo próprio titular", () => {
  const state = initialState();
  assert.throws(
    () => transferPlayer(state, "st", "p16"),
    /Posição incompatível/,
  );
  assert.throws(() => transferPlayer(state, "cb1", "p04"), /Já está escalado/);
  assert.throws(() => transferPlayer(state, "st", "p10"), /já ocupa/);
});
test("avaliação altera nota e ranking; valor próprio não altera custo", () => {
  const state = initialState();
  state.evaluations.p10 = {
    grade: 10,
    marketValue: 30,
    note: "Potencial de evolução.",
    source: "",
    author: "Equipe",
    updatedAt: new Date().toISOString(),
  };
  state.foreignLimit = 3;
  assert.equal(playerScore(findPlayer("p10"), state), 8.52);
  assert.equal(recommendations(state, "st")[0].current, true);
  assert.equal(ownValue(findPlayer("p10"), state), 30);
  assert.equal(findPlayer("p10").estimatedFee, 6.5);
});
test("nota zero e valor zero são avaliações válidas", () => {
  const state = initialState();
  state.evaluations.p10 = {
    grade: 0,
    marketValue: 0,
    note: "Cenário de demonstração.",
    source: "",
    author: "Equipe",
    updatedAt: new Date().toISOString(),
  };
  assert.equal(parseState(state).evaluations.p10.grade, 0);
  assert.equal(ownValue(findPlayer("p10"), state), 0);
});
test("exportação/importação preserva uma simulação completa", () => {
  const state = transferPlayer(initialState(), "st", "p14");
  state.favorites.push("p12");
  assert.deepEqual(parseState(JSON.parse(JSON.stringify(state))), state);
});
test("importação rejeita esquema inválido, orçamento, posições, duplicatas e limite incoerente", () => {
  const state = initialState();
  for (const invalid of [
    null,
    [],
    { ...state, schemaVersion: 99 },
    { ...state, budget: -1 },
    { ...state, budget: Infinity },
    { ...state, lineup: { ...state.lineup, st: "p16" } },
    { ...state, lineup: { ...state.lineup, cb1: "p04" } },
    { ...state, foreignLimit: 3.5 },
    { ...state, favorites: ["unknown"] },
  ]) {
    assert.throws(() => parseState(invalid), /inválido/);
  }
});
test("cenário antigo com limite menor que os estrangeiros do elenco é ajustado", () => {
  const state = { ...initialState("inter"), foreignLimit: 3 };
  const parsed = parseState(state);
  assert.equal(parsed.foreignLimit, Math.max(11, foreignCount(state)));
});
test("fontes aceitam apenas HTTP(S); importação rejeita avaliação malformada", () => {
  assert.equal(safeSource("https://example.org/noticia"), true);
  assert.equal(safeSource("javascript:alert(1)"), false);
  assert.equal(safeSource("data:text/html,test"), false);
  assert.equal(safeSource("link-invalido"), false);
  const state = initialState();
  state.evaluations.p10 = {
    grade: 11,
    marketValue: 5,
    note: "Teste.",
    source: "",
    author: "Equipe",
    updatedAt: new Date().toISOString(),
  };
  assert.throws(() => parseState(state), /inválido/);
});

test("elencos reais começam completos e respeitam o limite de estrangeiros", () => {
  for (const club of ["inter", "gremio", "palmeiras", "flamengo"]) {
    const state = initialState(club);
    assert.equal(currentPlayers(state).length, 11);
    assert.ok(foreignCount(state) <= state.foreignLimit);
    assert.ok(state.squadIds.length > 11);
    assert.deepEqual(parseState(state), state);
  }
});

test("país sem confirmação impede recomendação de contratação", () => {
  const state = initialState("inter");
  state.budget = 100;
  state.foreignLimit = 11;
  assert.ok(
    eligibility(state, "st", findPlayer("flamengo-joaquin-freitas")).includes(
      "País não confirmado na fonte",
    ),
  );
});
test("troca interna não consome orçamento e mantém o titular no banco", () => {
  const state = initialState("inter");
  state.budget = 0;
  state.foreignLimit = foreignCount(state);
  const next = transferPlayer(state, "st", "inter-sanabria");
  assert.equal(acquisitionCost(state, findPlayer("inter-sanabria")), 0);
  assert.equal(next.budget, 0);
  assert.ok(next.squadIds.includes("inter-alerrandro"));
  assert.ok(!Object.values(next.lineup).includes("inter-alerrandro"));
  // Escalar quem já é do elenco não muda a contagem de estrangeiros.
  assert.equal(foreignCount(next), foreignCount(state));
});
test("formações preservam atletas compatíveis, sem duplicação ou custo", () => {
  const state = initialState("inter");
  for (const formation of formations) {
    const next = arrangeFormation(state, formation);
    assert.equal(
      new Set(currentPlayers(next).map((p) => p.id)).size,
      currentPlayers(next).length,
    );
    assert.equal(next.budget, state.budget);
    assert.ok(foreignCount(next) <= next.foreignLimit);
    for (const slot of getSlots(formation)) {
      const id = next.lineup[slot.id];
      if (id) assert.ok(compatible(findPlayer(id), slot));
    }
    assert.deepEqual(parseState(next), next);
  }
  const fourFourTwo = arrangeFormation(state, "4-4-2");
  // A segunda vaga de atacante usa o reserva do elenco.
  assert.equal(fourFourTwo.lineup.cm2, "inter-sanabria");
  assert.equal(fourFourTwo.lineup.cb2, "inter-gabriel-mercado");
});
test("limpar permite vagas abertas e completar usa somente o elenco", () => {
  const state = initialState("inter");
  const empty = clearLineup(state);
  assert.equal(currentPlayers(empty).length, 0);
  assert.deepEqual(parseState(empty), empty);
  const full = arrangeFormation(empty, "4-3-3");
  assert.equal(currentPlayers(full).length, 11);
  assert.ok(currentPlayers(full).every((p) => state.squadIds.includes(p.id)));
  assert.equal(full.budget, state.budget);
});
test("remanejamento aceita posições compatíveis e rejeita goleiro no ataque", () => {
  const state = initialState("inter");
  const next = swapSlots(state, "cb1", "cb2");
  assert.equal(next.lineup.cb1, state.lineup.cb2);
  assert.equal(next.lineup.cb2, state.lineup.cb1);
  assert.equal(next.budget, state.budget);
  assert.throws(() => swapSlots(state, "gk", "st"), /compatíveis/);
});
test("versão anterior é migrada sem perder avaliações", () => {
  const old = initialState();
  const legacy = { ...old, schemaVersion: 1 };
  delete legacy.squadIds;
  delete legacy.formation;
  delete legacy.clubId;
  const migrated = parseState(legacy);
  assert.equal(migrated.schemaVersion, 2);
  assert.equal(migrated.clubId, "demo");
  assert.deepEqual(migrated.lineup, old.lineup);
});
