import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  resetScenario,
  teamScore,
  transferPlayer,
  undoLastTransfer,
} from "../src/domain.ts";

test("desfazer contratação devolve orçamento, titular e tira o atleta do elenco", () => {
  const state = initialState();
  const hired = transferPlayer(state, "st", "p12");
  assert.ok(hired.budget < state.budget);
  const undone = undoLastTransfer(hired);
  assert.equal(undone.budget, state.budget);
  assert.equal(undone.lineup.st, state.lineup.st);
  assert.equal(undone.squadIds.includes("p12"), state.squadIds.includes("p12"));
  assert.equal(undone.transfers.length, 0);
});
test("desfazer sem trocas avisa o usuário", () => {
  assert.throws(() => undoLastTransfer(initialState()), /Não há troca/);
});
test("desfazer recusa quando a escalação mudou depois da troca", () => {
  const hired = transferPlayer(initialState(), "st", "p12");
  const changed = { ...hired, lineup: { ...hired.lineup, st: null } };
  assert.throws(() => undoLastTransfer(changed), /escalação mudou/);
});
test("restaurar volta ao cenário inicial e mantém o limite de estrangeiros", () => {
  const base = { ...initialState(), foreignLimit: 5 };
  const hired = transferPlayer(base, "st", "p12");
  const reset = resetScenario(hired);
  assert.equal(reset.budget, initialState().budget);
  assert.deepEqual(reset.lineup, initialState().lineup);
  assert.equal(reset.transfers.length, 0);
  assert.equal(reset.foreignLimit, 5);
});
test("nota média do time considera só os escalados", () => {
  const state = initialState();
  const avg = teamScore(state);
  assert.ok(avg > 0 && avg <= 10);
  const empty = { ...state, lineup: Object.fromEntries(Object.keys(state.lineup).map((k) => [k, null])) };
  assert.equal(teamScore(empty), 0);
});
