import { test } from "node:test";
import assert from "node:assert/strict";
import { players } from "../src/data.ts";
import {
  research,
  validateResearch,
  latestClosedWindow,
  todayInBrazil,
  estimateTarget,
  pilotTargets,
  targetFromPlayer,
  globalExclusions,
} from "../src/valuation.ts";
import type {
  ResearchCollection,
  ResearchDeal,
  Target,
} from "../src/valuation.ts";

const asOf = "2026-11-15";
const target: Target = {
  id: "target",
  name: "Centroavante de teste",
  age: 25,
  position: "CA",
  club: "Equipe teste",
};
const window = latestClosedWindow(asOf)!;
function paid(
  id: string,
  price: number,
  extra: Partial<ResearchDeal> = {},
): ResearchDeal {
  return {
    id,
    playerName: id,
    catalogPlayerId: null,
    position: "CA",
    age: 25,
    announcedOn: "2026-08-15",
    windowId: window.id,
    windowConfirmed: true,
    buyer: "Clube brasileiro",
    seller: "Origem",
    destination: "BR-A",
    kind: "permanent",
    rightsPct: 100,
    fee: {
      amount: price,
      currency: "BRL",
      basis: "fixed",
      brlMillions: price,
      bonuses: null,
    },
    review: "reviewed",
    evidence: [
      {
        publisher: "Fonte teste",
        url: "https://example.org/transfer",
        publishedOn: "2026-08-15",
        checkedAt: "2026-09-12",
        type: "press",
        note: "Dados sintéticos exclusivos dos testes.",
      },
    ],
    notes: "Fixture; não integra a base publicada.",
    ...extra,
  };
}
function dataset(deals: ResearchDeal[]): ResearchCollection {
  return { ...research, deals };
}

test("base curada valida fontes, moedas, direitos e integridade dos IDs", () => {
  validateResearch(research);
  assert.equal(
    new Set(research.deals.map((d) => d.id)).size,
    research.deals.length,
  );
  for (const d of research.deals)
    if (d.catalogPlayerId)
      assert.ok(
        players.some((p) => p.id === d.catalogPlayerId),
        d.catalogPlayerId,
      );
  // Oito do catálogo oficial, mais Mikael, Pedro Raul e Alex Arce da análise MC.
  assert.equal(pilotTargets(players).length, 13);
});
test("janela só muda após o encerramento completo no horário de Brasília", () => {
  assert.equal(todayInBrazil(new Date("2026-09-12T02:59:59Z")), "2026-09-11");
  assert.equal(
    latestClosedWindow(todayInBrazil(new Date("2026-09-12T02:59:59Z")))?.id,
    "br-a-2026-1",
  );
  assert.equal(
    latestClosedWindow(todayInBrazil(new Date("2026-09-12T03:00:00Z")))?.id,
    "br-a-2026-2",
  );
  assert.equal(latestClosedWindow("2025-01-01"), null);
});
test("três compras independentes produzem faixa observada e mediana, sem preço fictício", () => {
  const result = estimateTarget(
    target,
    asOf,
    dataset([paid("a", 10), paid("b", 30), paid("c", 20)]),
  );
  assert.equal(result.status, "reference");
  assert.deepEqual([result.low, result.median, result.high], [10, 20, 30]);
  const even = estimateTarget(
    target,
    asOf,
    dataset([paid("a", 10), paid("b", 20), paid("c", 30), paid("d", 40)]),
  );
  assert.equal(even.median, 25);
});
test("amostra insuficiente permanece sem preço, inclusive zero e câmbio ausente", () => {
  const result = estimateTarget(
    target,
    asOf,
    dataset([
      paid("a", 10),
      paid("b", 20),
      paid("free", 0),
      paid("fx", 30, {
        fee: {
          amount: 5,
          currency: "EUR",
          basis: "fixed",
          brlMillions: null,
          bonuses: null,
        },
      }),
    ]),
  );
  assert.equal(result.status, "insufficient");
  assert.equal(result.low, null);
  assert.equal(result.median, null);
  assert.equal(result.high, null);
  assert.equal(result.comparable.length, 2);
});
test("não mistura empréstimos, parcelas de direitos, custos contábeis e negócios conflitantes", () => {
  const bad = [
    paid("loan", 9, { kind: "loan" }),
    paid("partial", 12, { rightsPct: 50 }),
    paid("accounting", 20, {
      fee: {
        amount: 20,
        currency: "BRL",
        basis: "accounting-total",
        brlMillions: 20,
        bonuses: null,
      },
    }),
    paid("conflict", 100, { review: "conflict" }),
    paid("unknown", 100, { rightsPct: null }),
    paid("junior", 2, { destination: "BR-U20" }),
    paid("winger", 50, { position: "PD" }),
  ];
  const result = estimateTarget(
    target,
    asOf,
    dataset([...bad, paid("a", 10), paid("b", 20)]),
  );
  assert.equal(result.status, "insufficient");
  assert.deepEqual(
    result.comparable.map((d) => d.id),
    ["a", "b"],
  );
});
test("remove o próprio jogador e limita diferença de idade sem inventar idade ausente", () => {
  const result = estimateTarget(
    target,
    asOf,
    dataset([
      paid("target", 50),
      paid("self", 60, { catalogPlayerId: "target" }),
      paid("old", 20, { age: 30 }),
      paid("unknown", 30, { age: null }),
      paid("edge", 10, { age: 29 }),
    ]),
  );
  assert.deepEqual(
    result.comparable.map((d) => d.id),
    ["edge"],
  );
  assert.equal(
    estimateTarget(
      { ...target, age: null },
      asOf,
      dataset([paid("a", 1), paid("b", 2), paid("c", 3)]),
    ).median,
    null,
  );
});
test("uma janela nova vazia não reutiliza a anterior silenciosamente", () => {
  const data = dataset([paid("a", 10), paid("b", 20), paid("c", 30)]);
  data.windows = [
    ...data.windows,
    {
      id: "br-a-2027-1",
      label: "Teste",
      startsOn: "2027-01-01",
      internationalStartsOn: "2027-01-01",
      endsOn: "2027-03-01",
      sourceUrl: "https://example.org/calendario",
    },
  ];
  const result = estimateTarget(target, "2027-03-02", data);
  assert.equal(result.window?.id, "br-a-2027-1");
  assert.equal(result.median, null);
  assert.equal(result.comparable.length, 0);
  assert.equal(result.stale, true);
});

test("relatos duplicados do mesmo atleta não inflam a amostra", () => {
  const result = estimateTarget(
    target,
    asOf,
    dataset([
      paid("a", 10, { playerName: "José Silva" }),
      paid("b", 20, { playerName: "  JOSE   SILVA " }),
      paid("c", 30, { playerName: target.name }),
      paid("d", 40, { playerName: "Outro atleta" }),
    ]),
  );
  assert.deepEqual(
    result.comparable.map((d) => d.id),
    ["a", "d"],
  );
  assert.equal(result.median, null);
  assert.ok(
    result.matching
      .find((m) => m.deal.id === "b")!
      .reasons.includes("Jogador já representado por outro comparável"),
  );
});
test("não usa fontes futuras e separa dados de demonstração da referência monetária", () => {
  const future = paid("later", 100, {
    evidence: [
      {
        publisher: "Fonte teste",
        url: "https://example.org/later",
        publishedOn: "2026-12-01",
        checkedAt: "2026-12-02",
        type: "press",
        note: "Fixture",
      },
    ],
  });
  assert.ok(
    globalExclusions(future, window, asOf).includes(
      "Sem fonte datada disponível na data de análise",
    ),
  );
  const player = players.find((p) => p.id === "palmeiras-vitor-roque")!;
  assert.deepEqual(
    targetFromPlayer({
      ...player,
      score: 0,
      estimatedFee: 999,
      baseValue: 111,
    }),
    targetFromPlayer(player),
  );
});
test("casos reais mantêm conflitos, dados não divulgados e participações parciais explícitos", () => {
  const freitas = research.deals.find(
    (d) => d.id === "flamengo-joaquin-freitas",
  )!;
  assert.ok(
    globalExclusions(freitas, window, asOf).includes(
      "Valores ou condições em divergência",
    ),
  );
  assert.equal(
    research.deals.find((d) => d.id === "inter-sanabria")!.fee.amount,
    null,
  );
  assert.equal(
    research.deals.find((d) => d.id === "nicolas-azambuja")!.rightsPct,
    70,
  );
  assert.equal(
    research.deals.find((d) => d.id === "chris-ramos-historico")!.windowId,
    null,
  );
});
test("validação rejeita valores inconsistentes, fonte insegura e datas inexistentes", () => {
  for (const change of [
    (d: ResearchDeal) => {
      d.fee.brlMillions = -1;
    },
    (d: ResearchDeal) => {
      d.fee.brlMillions = 50;
    },
    (d: ResearchDeal) => {
      d.evidence[0].url = "javascript:alert(1)";
    },
    (d: ResearchDeal) => {
      d.evidence[0].publishedOn = "2026-02-30";
    },
    (d: ResearchDeal) => {
      d.rightsPct = 101;
    },
  ]) {
    const data = dataset([paid("a", 10)]);
    change(data.deals[0]);
    assert.throws(() => validateResearch(data), /Base de negociações inválida/);
  }
});
