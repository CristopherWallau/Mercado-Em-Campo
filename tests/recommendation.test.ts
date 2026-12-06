import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  findPlayer,
  parseState,
  recommendations,
  acquisitionCost,
  eligibility,
  transferPlayer,
  playerScore,
  foreignCount,
} from "../src/domain.ts";
import {
  assessmentKey,
  planKey,
  contextualRecommendation,
  referenceInBrl,
  emptyRecommendation,
} from "../src/recommendation.ts";
import type {
  ExternalReference,
  ScoutingAssessment,
} from "../src/recommendation.ts";
const date = "2026-11-15";
const stamp = "2026-11-15T12:00:00Z";
const p = findPlayer("gremio-carlos-vinicius");
function reference(extra: Partial<ExternalReference> = {}): ExternalReference {
  return {
    provider: "Outro",
    low: 20,
    high: 20,
    currency: "BRL",
    asOf: date,
    source: "https://example.org/fixture",
    rightsPct: 100,
    conditions: "Dados sintéticos exclusivos dos testes.",
    rateToBrl: 1,
    fxDate: null,
    fxSource: "",
    updatedAt: stamp,
    entry: "manual",
    ...extra,
  };
}
const assessment: ScoutingAssessment = {
  tactical: 8,
  need: 6,
  opinion: 7,
  project: 9,
  note: "Fixture para testar os critérios.",
  source: "",
  updatedAt: stamp,
};
function fixture() {
  const s = initialState("inter");
  s.budget = 100;
  s.recommendation.references[p.id] = reference();
  s.recommendation.plans[planKey(s, p.id)] = {
    transferFee: 20,
    upfrontExtras: 0,
    monthlyWageThousands: 300,
    rightsPct: 100,
    source: "",
    note: "Fixture.",
    updatedAt: stamp,
  };
  s.recommendation.assessments[assessmentKey(s, "st", p.id)] = {
    ...assessment,
  };
  return s;
}

test("nota contextual usa apenas critérios ativos e não usa notas fictícias", () => {
  const s = fixture();
  const result = contextualRecommendation(s, "st", p, date);
  assert.equal(result.score, 7);
  assert.equal(result.coverage, 100);
  assert.equal(result.parts.find((c) => c.key === "financial")!.value, 5);
  assert.equal(
    contextualRecommendation(
      s,
      "st",
      { ...p, score: 10, estimatedFee: 999, baseValue: 999 },
      date,
    ).score,
    7,
  );
  // A nota exibida ao usuário é a nota MC do catálogo, não a contextual.
  assert.equal(playerScore(p, s), p.score);
});
test("dados ausentes ficam pendentes; nota zero é uma avaliação válida", () => {
  const s = fixture();
  s.recommendation.assessments[assessmentKey(s, "st", p.id)].tactical = null;
  assert.equal(contextualRecommendation(s, "st", p, date).score, null);
  assert.equal(contextualRecommendation(s, "st", p, date).coverage, 70);
  s.recommendation.assessments[assessmentKey(s, "st", p.id)].tactical = 0;
  assert.equal(contextualRecommendation(s, "st", p, date).score, 4.6);
});
test("referência sem custo documentado não substitui o custo fictício nem gera nota financeira", () => {
  const s = fixture();
  delete s.recommendation.plans[planKey(s, p.id)];
  assert.equal(acquisitionCost(s, p), p.estimatedFee);
  assert.equal(contextualRecommendation(s, "st", p, date).score, null);
  s.recommendation.references[p.id].high = 99;
  assert.equal(acquisitionCost(s, p), p.estimatedFee);
});
test("custo planejado soma despesas, atualiza orçamento e mantém valor externo independente", () => {
  const s = fixture();
  const plan = s.recommendation.plans[planKey(s, p.id)];
  plan.transferFee = 10;
  plan.upfrontExtras = 2;
  assert.equal(acquisitionCost(s, p), 12);
  const next = transferPlayer(s, "st", p.id);
  assert.equal(next.budget, 88);
  assert.equal(next.transfers.at(-1)!.fee, 12);
  assert.equal(next.recommendation.references[p.id].low, 20);
  assert.equal(acquisitionCost(next, p), 0);
});
test("teto por jogador bloqueia salário alto ou ausente mesmo com nota elevada", () => {
  const s = fixture();
  s.recommendation.policy.monthlyWageCapThousands = 250;
  assert.ok(
    eligibility(s, "st", p).includes("Acima do teto salarial por jogador"),
  );
  assert.equal(contextualRecommendation(s, "st", p, date).score, 7);
  s.recommendation.plans[planKey(s, p.id)].monthlyWageThousands = null;
  assert.ok(
    eligibility(s, "st", p).includes(
      "Salário não informado para o teto definido",
    ),
  );
  const incumbent = findPlayer(s.lineup.st!);
  assert.deepEqual(eligibility(s, "st", incumbent), []);
});

test('custos pequenos não são arredondados para zero e não permitem saldo negativo',()=>{
 const s=fixture();s.budget=0.001;s.recommendation.plans[planKey(s,p.id)].transferFee=0.001;
 assert.equal(acquisitionCost(s,p),0.001);assert.equal(transferPlayer(s,'st',p.id).budget,0);
 s.recommendation.plans[planKey(s,p.id)].transferFee=0.002;
 assert.ok(eligibility(s,'st',p).includes('Acima do orçamento'));
 assert.throws(()=>transferPlayer(s,'st',p.id),/orçamento/);
});
test("referência antiga, futura, sem câmbio ou com direitos distintos não vira relação valor/custo", () => {
  for (const ref of [
    reference({ asOf: "2025-01-01" }),
    reference({ asOf: "2026-12-01" }),
    reference({ currency: "EUR", rateToBrl: null }),
    reference({ rightsPct: 50 }),
  ]) {
    const s = fixture();
    s.recommendation.references[p.id] = ref;
    assert.equal(
      contextualRecommendation(s, "st", p, date).parts.find(
        (c) => c.key === "financial",
      )!.value,
      null,
    );
  }
  const s = fixture();
  s.recommendation.plans[planKey(s, p.id)].rightsPct = 50;
  assert.equal(contextualRecommendation(s, "st", p, date).score, null);
});
test("conversão estrangeira é explícita, documentada e limitada à nota financeira", () => {
  const ref = reference({
    low: 2,
    high: 4,
    currency: "EUR",
    rateToBrl: 6,
    fxDate: date,
    fxSource: "https://example.org/fx",
  });
  assert.deepEqual(referenceInBrl(ref, 180, date), {
    low: 12,
    high: 24,
    midpoint: 18,
    reason: null,
  });
  const s = fixture();
  s.recommendation.references[p.id] = ref;
  assert.equal(acquisitionCost(s, p), 20);
  assert.equal(
    contextualRecommendation(s, "st", p, date).parts.find(
      (c) => c.key === "financial",
    )!.value,
    4.5,
  );
});
test("critérios desativados não exigem dados e mudar pesos recalcula o ranking", () => {
  const s = fixture();
  delete s.recommendation.references[p.id];
  s.recommendation.policy.weights = {
    tactical: 100,
    need: 0,
    opinion: 0,
    financial: 0,
    project: 0,
  };
  assert.equal(contextualRecommendation(s, "st", p, date).score, 8);
  s.recommendation.policy.weights = {
    tactical: 0,
    need: 0,
    opinion: 100,
    financial: 0,
    project: 0,
  };
  assert.notEqual(contextualRecommendation(s, "st", p, date).score, 8);
});
test("pódio dos casos MC compara apenas o grupo analisado, pela nota MC", () => {
  const s = fixture();
  // Sem vaga de estrangeiro no elenco, Arce (Paraguai) fica de fora.
  s.foreignLimit = foreignCount(s);
  const ranked = recommendations(s, "st");
  assert.ok(
    ranked.every((r) =>
      [
        "inter-alerrandro",
        "inter-sanabria",
        "rivadavia-alex-arce",
        "corinthians-pedro-raul",
        "crb-mikael",
      ].includes(r.player.id),
    ),
  );
  assert.equal(ranked[0].player.id, "crb-mikael");
  assert.equal(recommendations(s, "dm")[0].player.id, "bragantino-eric-ramires");
  assert.equal(recommendations(s, "cb2")[0].player.id, "inter-maripan");
});
test("análise muda com o clube, formação, vaga e objetivo, sem apagar o contexto anterior", () => {
  const s = fixture();
  assert.equal(contextualRecommendation(s, "st", p, date).score, 7);
  assert.equal(contextualRecommendation(s, "lw", p, date).score, null);
  const different = { ...s, formation: "4-4-2" as const };
  assert.equal(contextualRecommendation(different, "st", p, date).score, null);
  s.recommendation.policy.objective = "depth";
  assert.equal(contextualRecommendation(s, "st", p, date).score, null);
  s.recommendation.policy.objective = "immediate";
  assert.equal(contextualRecommendation(s, "st", p, date).score, 7);
  const other = { ...s, clubId: "palmeiras" };
  assert.equal(contextualRecommendation(other, "st", p, date).score, null);
});
test("migração de cenários anteriores preserva tudo e inicia os critérios vazios", () => {
  const s = initialState("inter");
  const old = { ...s } as Record<string, unknown>;
  delete old.recommendation;
  const loaded = parseState(old);
  assert.deepEqual(loaded.lineup, s.lineup);
  assert.deepEqual(loaded.recommendation, emptyRecommendation());
  const full = fixture();
  assert.deepEqual(parseState(JSON.parse(JSON.stringify(full))), full);
});
test("importação rejeita fonte insegura, faixa invertida, pesos zerados e custos inválidos", () => {
  const mutations = [
    (s: ReturnType<typeof fixture>) => {
      s.recommendation.references[p.id].source = "javascript:alert(1)";
    },
    (s: ReturnType<typeof fixture>) => {
      s.recommendation.references[p.id].high = 1;
    },
    (s: ReturnType<typeof fixture>) => {
      s.recommendation.policy.weights = {
        tactical: 0,
        need: 0,
        opinion: 0,
        financial: 0,
        project: 0,
      };
    },
    (s: ReturnType<typeof fixture>) => {
      s.recommendation.plans[planKey(s, p.id)].transferFee = -1;
    },
    (s: ReturnType<typeof fixture>) => {
      s.recommendation.references[p.id].asOf = "2026-02-30";
    },
    (s: ReturnType<typeof fixture>) => {
      s.recommendation.references[p.id].currency = "EUR";
      s.recommendation.references[p.id].fxDate = date;
    },
  ];
  for (const mutate of mutations) {
    const s = fixture();
    mutate(s);
    assert.throws(() => parseState(s), /inválido/);
  }
});
