import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialPocStudy,
  parsePoc,
  pocCases,
  pocChecks,
  pocProblems,
  rankPoc,
} from "../src/poc.ts";
import { applyPocProposal, pocFilledCount } from "../src/poc-proposal.ts";
import { todayInBrazil } from "../src/valuation.ts";

const on = todayInBrazil();
const winners = (id: "attack" | "midfield" | "defense") => {
  const c = applyPocProposal(initialPocStudy(id), on);
  return Object.fromEntries(
    pocCases(c).map((s) => [s.id, rankPoc(s.config, on).topIds]),
  );
};

test("a análise de exemplo completa os três grupos e passa nas verificações", () => {
  for (const id of ["attack", "midfield", "defense"] as const) {
    const empty = initialPocStudy(id);
    assert.equal(pocFilledCount(empty), 0);
    const c = applyPocProposal(empty, on);
    assert.deepEqual(pocProblems(c), []);
    assert.equal(pocFilledCount(c), 5);
    assert.deepEqual(parsePoc(JSON.parse(JSON.stringify(c))), parsePoc(c));
    assert.ok(pocChecks(c).every((x) => x.pass));
  }
});

test("ataque: Mikael substitui Alerrandro no cenário inicial", () => {
  const w = winners("attack");
  assert.deepEqual(w.base, ["crb-mikael"]);
  assert.deepEqual(w.zero, ["inter-alerrandro"]);
  assert.deepEqual(w["budget-foreign"], ["rivadavia-alex-arce"]);
});

test("meio: Eric Ramires é a reserva de Thiago Maia, que não concorre", () => {
  const w = winners("midfield");
  assert.deepEqual(w.base, ["bragantino-eric-ramires"]);
  assert.deepEqual(w.zero, ["inter-bruno-henrique"]);
  for (const ids of Object.values(w))
    assert.ok(!ids.includes("inter-thiago-maia"));
});

test("zaga: Maripán sucede Mercado e João Marcelo fica indisponível", () => {
  const c = applyPocProposal(initialPocStudy("defense"), on);
  const r = rankPoc(c, on);
  assert.deepEqual(r.topIds, ["inter-maripan"]);
  assert.ok(
    r.rows
      .find((x) => x.id === "cruzeiro-joao-marcelo")!
      .reasons.includes("Indisponível para contratação neste estudo"),
  );
});

test("o exemplo preserva o responsável já informado", () => {
  const c = { ...initialPocStudy("attack"), analyst: "Equipe" };
  assert.equal(applyPocProposal(c, on).analyst, "Equipe");
});
