import { test } from "node:test";
import assert from "node:assert/strict";
import bundled from "../src/content/free-transfers.json" with { type: "json" };
import { players } from "../src/data.ts";
import {
  validateFree,
  freeEstimate,
  freeBacktest,
  FREE_SOURCE,
} from "../src/free-estimate.ts";
import type { FreeCollection, FreeDeal } from "../src/free-estimate.ts";
import { buildFree } from "../scripts/free-source.mjs";
const target = { position: "CA" as const, birthDate: "2001-01-01", age: null };
function deal(i: number, extra: Partial<FreeDeal> = {}): FreeDeal {
  return {
    id: `r${i}`,
    playerId: `p${i}`,
    name: `Fixture ${i}`,
    birthDate: `2000-0${i}-01`,
    position: "CA",
    date: "2025-11-01",
    buyer: "Internacional",
    seller: "Fixture club",
    feeEur: i * 1e6,
    source: "https://example.org/test-only",
    ...extra,
  };
}
function fixture(): FreeCollection {
  return {
    version: 1,
    through: "2026-07-06",
    retrievedAt: "2026-11-16T03:30:00Z",
    source: FREE_SOURCE,
    license: "CC0-1.0",
    upstreamPaused: true,
    deals: [1, 2, 3, 4, 5].map((i) => deal(i)),
    excluded: {},
  };
}
test("faixa automática usa operações de jogadores distintos, posição, idade e data, sem cotações", () => {
  const data = fixture();
  validateFree(data);
  const result = freeEstimate(target, data, "2026-11-16");
  assert.equal(result.status, "reference");
  assert.equal(result.low, 2e6);
  assert.equal(result.median, 3e6);
  assert.equal(result.high, 4e6);
  assert.equal(result.stale, true);
  data.deals.push(
    deal(6, { position: "MEI", feeEur: 999e6 }),
    deal(7, { birthDate: "1980-01-01", feeEur: 999e6 }),
    deal(8, { date: "2026-11-01", feeEur: 999e6 }),
    deal(9, { date: "2020-01-01", feeEur: 999e6 }),
  );
  assert.equal(freeEstimate(target, data, "2026-11-16").median, 3e6);
  const changed = {
    ...target,
    score: 10,
    baseValue: 999,
    estimatedFee: 999,
    market_value_in_eur: 999e6,
  };
  assert.equal(freeEstimate(changed, data, "2026-11-16").median, 3e6);
});
test("não usa o próprio jogador, não duplica jogadores e preserva ausência de dados", () => {
  const data = fixture();
  data.deals.push(
    deal(6, { playerId: "p1", birthDate: "2000-01-01", date: "2025-10-01" }),
  );
  assert.equal(freeEstimate(target, data, "2026-11-16").comparables.length, 5);
  const self = freeEstimate(
    { ...target, birthDate: "2000-01-01" },
    data,
    "2026-11-16",
  );
  assert.equal(self.status, "insufficient");
  assert.equal(self.median, null);
  assert.equal(freeEstimate(target, data, "2026-11-16", "p1").median, null);
  assert.equal(freeEstimate({ position: "CA", age: null }, data).median, null);
  assert.equal(freeEstimate({ position: "CA", age: 25 }, data).median, null);
  assert.equal(freeEstimate({ ...target, position: "GOL" }, data).median, null);
  assert.equal(freeEstimate(target, data, "2025-01-01").median, null);
});
test("teste temporal não treina em operações do período de avaliação", () => {
  const data = fixture();
  data.deals.push(
    deal(6, { birthDate: "2001-02-01", date: "2026-03-01", feeEur: 3e6 }),
  );
  const score = freeBacktest(data);
  assert.equal(score.count, 1);
  assert.equal(score.medianPercentageError, 0);
  assert.equal(score.baselinePercentageError, 0);
  data.deals.push(deal(7, { date: "2026-02-01", feeEur: 999e6 }));
  const result = freeEstimate(
    { position: "CA", birthDate: "2001-02-01", age: null },
    { ...data, deals: data.deals.filter((d) => d.date < "2026-01-01") },
    "2026-03-01",
  );
  assert.equal(result.median, 3e6);
});
test("validação da base rejeita datas, campos, valores e URLs inválidos", () => {
  for (const extra of [
    { feeEur: 0 },
    { feeEur: null },
    { date: "2027-01-01" },
    { birthDate: "2026-02-30" },
    { source: "javascript:alert(1)" },
    { position: "banana" },
  ]) {
    const data = fixture();
    Object.assign(data.deals[0], extra);
    assert.throws(() => validateFree(data));
  }
  const duplicate = fixture();
  duplicate.deals.push(duplicate.deals[0]);
  assert.throws(() => validateFree(duplicate));
});
test("importador usa montantes de operações e clubes exatos, exclui datas futuras e valores desconhecidos", () => {
  const p = {
    player_id: "10",
    name: "Jogador de teste",
    date_of_birth: "2000-01-01 00:00:00",
    sub_position: "Centre-Forward",
    market_value_in_eur: "999999999",
  };
  const t = {
    player_id: "10",
    transfer_date: "2025-11-01",
    from_club_id: "1",
    to_club_id: "2",
    from_club_name: "Fixture",
    to_club_name: "Internacional",
    transfer_fee: "2000000",
    market_value_in_eur: "999999999",
  };
  const input = [
    t,
    { ...t, to_club_name: "Santos Laguna" },
    { ...t, to_club_name: "Atlético Madrid" },
    { ...t, transfer_date: "2028-01-01" },
    { ...t, transfer_fee: "" },
    { ...t, transfer_fee: "0" },
    t,
  ];
  const data = buildFree([p], input, {
    through: "2026-07-06",
    retrievedAt: "2026-11-16T03:30:00Z",
  });
  assert.equal(data.deals.length, 1);
  assert.equal(data.deals[0].feeEur, 2e6);
  assert.equal(data.excluded.otherMarket, 2);
  assert.equal(data.excluded.unknownOrZeroFee, 2);
  assert.equal(data.excluded.duplicate, 1);
  assert.ok(!JSON.stringify(data).includes("999999999"));
  assert.throws(() => buildFree([p], [], { through: "2026-07-06" }), /Nenhuma/);
});
test("snapshot publicado é válido, histórico e não modifica as estimativas fictícias do catálogo", () => {
  validateFree(bundled);
  assert.ok(bundled.deals.length > 100);
  assert.ok(bundled.deals.every((d) => d.date <= bundled.through));
  const before = JSON.stringify(players);
  players.filter((p) => p.real).forEach((p) => freeEstimate(p, bundled));
  assert.equal(JSON.stringify(players), before);
});
