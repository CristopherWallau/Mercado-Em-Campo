import { test, expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { initialState } from "../../src/domain";
import { initialPoc, initialPocStudy, pocCases } from "../../src/poc";
import { todayInBrazil } from "../../src/valuation";
import type { AppState } from "../../src/domain";
import { readFile } from "node:fs/promises";
import { players } from "../../src/data";
import freeData from "../../src/content/free-transfers.json" with { type: "json" };

test("importação esportiva usa exemplo real parcial, preserva avaliações e pede autorização para substituir", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Centroavante · Alerrandro", exact: true })
    .click();
  await page
    .getByLabel("Avaliação esportiva de Alex Arce no estudo", { exact: true })
    .fill("8");
  await page
    .getByLabel("Taxa de Alex Arce no estudo", { exact: true })
    .fill("30");
  await page.locator(".poc-data-import summary").click();
  const templateDownload = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "Baixar modelo dos 15 jogadores",
      exact: true,
    })
    .click();
  const template = await readFile(
    (await (await templateDownload).path())!,
    "utf8",
  );
  expect(template.trim().split(/\r?\n/)).toHaveLength(16);
  expect(template).toContain("inter-thiago-maia");
  await page
    .getByRole("button", {
      name: "Carregar exemplo real parcial · Arce",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Conferir estatísticas antes de importar",
      exact: true,
    })
    .click();
  await expect(page.locator(".poc-data-import")).toContainText(
    "1 linhas válidas",
  );
  await page
    .getByRole("button", {
      name: "Aplicar estatísticas selecionadas",
      exact: true,
    })
    .click();
  await expect(
    page.locator(".poc-data-import").getByRole("status"),
  ).toContainText("1 jogador(es)");
  await expect(page.locator(".poc-observation")).toContainText("2.525 minutos");
  await expect(
    page.locator(".poc-observation tbody tr").filter({ hasText: "Gols" }),
  ).toContainText("0,71");
  await expect(
    page.getByLabel("Avaliação esportiva de Alex Arce no estudo", {
      exact: true,
    }),
  ).toHaveValue("8");
  await expect(
    page.getByLabel("Taxa de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("30");
  await expect(
    page.getByLabel("Disponibilidade de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("unknown");
  await page
    .getByRole("button", {
      name: "Carregar exemplo real parcial · Arce",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Conferir estatísticas antes de importar",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Aplicar estatísticas selecionadas",
      exact: true,
    })
    .click();
  await expect(
    page.locator(".poc-data-import").getByRole("alert"),
  ).toContainText("Autorize substituir");
  await page
    .getByLabel("Permitir substituir estatísticas existentes", { exact: true })
    .check();
  await page
    .getByRole("button", {
      name: "Aplicar estatísticas selecionadas",
      exact: true,
    })
    .click();
  await page.reload();
  await expect(page.locator(".poc-observation")).toContainText("2.525 minutos");
  await expect(
    page.getByLabel("Avaliação esportiva de Alex Arce no estudo", {
      exact: true,
    }),
  ).toHaveValue("8");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .locator(".poc-data-import")
    .screenshot({ path: `.tmp/estatisticas-${info.project.name}.png` });
});

test("estatísticas em lote reaproveitam a base entre grupos, encerram a rodada e entram no relatório congelado", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const draft = initialPocStudy("attack");
  draft.analyst = "Analista sintético";
  for (const id of draft.selected)
    Object.assign(draft.inputs[id], {
      tactical: 7,
      quality: 7,
      project: 7,
      fee: 3,
      extras: 1,
      note: "Fixture sintética exclusiva do teste.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese sintética.",
      },
    });
  await page.addInitScript((draft) => {
    const base = "mercado-em-campo:poc:v1:guest:inter";
    if (!localStorage.getItem(base + ":study:attack"))
      localStorage.setItem(base + ":study:attack", JSON.stringify(draft));
    if (!localStorage.getItem(base + ":active-study"))
      localStorage.setItem(base + ":active-study", "attack");
  }, draft);
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  async function record() {
    await page
      .getByLabel("Avaliador independente do estudo", { exact: true })
      .fill("Outro avaliador sintético");
    for (const c of pocCases(draft)) {
      await page
        .getByLabel(`Escolha da equipe em ${c.label}`, { exact: true })
        .selectOption("inter-alerrandro");
      await page
        .getByLabel(`Justificativa da equipe em ${c.label}`, { exact: true })
        .fill("Escolha sintética de teste.");
    }
    await page
      .getByLabel(
        "Registrei estas escolhas antes de consultar o ranking desta rodada.",
      )
      .check();
    await page
      .getByRole("button", {
        name: "Registrar rodada e revelar resultados",
        exact: true,
      })
      .click();
    await expect(page.locator(".poc-results")).toBeVisible();
  }
  await record();
  await page.locator(".poc-data-import summary").click();
  const tsv =
    "jogador_id\ttemporada\tcompeticao\tminutos\tjogos\tgols\tassistencias\tfonte\tconsultado_em\n" +
    `rivadavia-alex-arce\t2026\tFixture sintética\t900\t10\t5\t0\thttps://example.org/test-only\t${todayInBrazil()}\n` +
    `crb-crystopher\t2026\tFixture sintética\t900\t10\t0\t3\thttps://example.org/test-only\t${todayInBrazil()}\n`;
  await page
    .getByLabel("Arquivo de estatísticas do estudo", { exact: true })
    .setInputFiles({
      name: "fixture.tsv",
      mimeType: "text/tab-separated-values",
      buffer: Buffer.from(tsv),
    });
  await page
    .getByRole("button", {
      name: "Conferir estatísticas antes de importar",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", {
      name: "Aplicar estatísticas selecionadas",
      exact: true,
    })
    .click();
  await expect(page.locator(".poc-results")).toHaveCount(0);
  await expect(
    page.getByLabel("Escolha da equipe em Cenário inicial", { exact: true }),
  ).toHaveValue("");
  await expect(
    page.getByRole("button", {
      name: "Baixar última rodada salva",
      exact: true,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Meio · reserva de Thiago Maia", exact: true })
    .click();
  await expect(page.locator(".poc-observation")).toContainText("900 minutos");
  await expect(
    page
      .locator(".poc-observation tbody tr")
      .filter({ hasText: "Assistências" }),
  ).toContainText("0,3");
  await expect(
    page.getByLabel("Avaliação esportiva de Crystopher no estudo", {
      exact: true,
    }),
  ).toHaveValue("");
  await page
    .getByRole("button", { name: "Centroavante · Alerrandro", exact: true })
    .click();
  await expect(
    page.getByLabel("Avaliação esportiva de Alex Arce no estudo", {
      exact: true,
    }),
  ).toHaveValue("7");
  await expect(
    page.getByLabel("Taxa de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("3");
  await record();
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório da rodada", exact: true })
    .click();
  const report = JSON.parse(
    await readFile((await (await downloading).path())!, "utf8"),
  );
  expect(report.method).toBe("recomendacao-esportiva-v5");
  expect(report.round.statisticalEvidence).toHaveLength(1);
  expect(report.round.statisticalEvidence[0].id).toBe("rivadavia-alex-arce");
  expect(report.round.statisticalEvidence[0].derived.per90.goals).toBe(0.5);
  expect(report.round.config.inputs["rivadavia-alex-arce"].quality).toBe(7);
});

test("regra revisada recomenda Arce quando viável, remove o bônus de custo e preserva o relatório v4", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const draft = initialPocStudy("attack");
  draft.budget = 20;
  draft.analyst = "Analista de regressão sintética";
  draft.weights = { tactical: 20, quality: 40, affordability: 30, project: 10 };
  const values: Record<
    string,
    [number, number, number, number | null, number | null]
  > = {
    "inter-alerrandro": [8, 6, 6.8, null, null],
    "inter-sanabria": [5.5, 5, 6, null, null],
    "rivadavia-alex-arce": [8.5, 8.5, 7, 30, 3.5],
    "corinthians-pedro-raul": [7.5, 6, 6, 0, 3],
    "crb-mikael": [6.5, 6, 6, 11.6, 2],
  };
  for (const [id, [tactical, quality, project, fee, extras]] of Object.entries(
    values,
  ))
    Object.assign(draft.inputs[id], {
      tactical,
      quality,
      project,
      fee,
      extras,
      note: "Fixture de regressão: números da comparação, sem avaliação independente real.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese sintética exclusiva do teste.",
      },
    });
  const legacy = {
    method: "inter-tres-grupos-v4",
    round: {
      id: "fixture-v4",
      method: "inter-tres-grupos-v4",
      cases: [
        {
          id: "budget-foreign",
          topIds: ["inter-alerrandro"],
          rows: [
            { id: "inter-alerrandro", score: 7.68 },
            { id: "rivadavia-alex-arce", score: 6.2875 },
          ],
        },
      ],
    },
  };
  await page.addInitScript(
    ({ draft, legacy }) => {
      const base = "mercado-em-campo:poc:v1:guest:inter";
      localStorage.setItem(base + ":study:attack", JSON.stringify(draft));
      localStorage.setItem(
        base + ":study:attack:last-report",
        JSON.stringify(legacy),
      );
      localStorage.setItem(base + ":active-study", "attack");
    },
    { draft, legacy },
  );
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await expect(
    page.getByLabel("Peso de Custo no orçamento no estudo", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Peso de Avaliação esportiva no estudo", { exact: true }),
  ).toHaveValue("40");
  await expect(page.locator(".poc-weight-grid")).toContainText("57,1");
  await page
    .getByLabel("Avaliador independente do estudo", { exact: true })
    .fill("Avaliador B sintético");
  for (const c of pocCases(draft)) {
    await page
      .getByLabel(`Escolha da equipe em ${c.label}`, { exact: true })
      .selectOption(
        c.id === "budget-foreign" ? "rivadavia-alex-arce" : "inter-alerrandro",
      );
    await page
      .getByLabel(`Justificativa da equipe em ${c.label}`, { exact: true })
      .fill("Fixture sintética de regressão do método revisado.");
  }
  await page
    .getByLabel(
      "Registrei estas escolhas antes de consultar o ranking desta rodada.",
    )
    .check();
  await page
    .getByRole("button", {
      name: "Registrar rodada e revelar resultados",
      exact: true,
    })
    .click();
  await expect(page.locator(".poc-metrics").first()).toContainText("6/6");
  await page
    .getByLabel("Cenário detalhado do estudo", { exact: true })
    .selectOption("budget-foreign");
  const rows = page.locator(".poc-results tbody tr");
  await expect(rows.first()).toContainText("Alex Arce");
  await expect(rows.first()).toContainText("8,29");
  await expect(rows.filter({ hasText: "Alerrandro" })).toContainText("6,69");
  await expect(
    page
      .locator(".poc-results")
      .getByRole("columnheader", { name: "NOTA ESPORTIVA", exact: true }),
  ).toBeVisible();
  const oldDownload = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "Baixar rodada anterior · inter-tres-grupos-v4",
      exact: true,
    })
    .click();
  expect(
    JSON.parse(await readFile((await (await oldDownload).path())!, "utf8")),
  ).toEqual(legacy);
  const newDownload = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório da rodada", exact: true })
    .click();
  const report = JSON.parse(
    await readFile((await (await newDownload).path())!, "utf8"),
  );
  expect(report.method).toBe("recomendacao-esportiva-v5");
  expect(report.round.config.weights.affordability).toBe(0);
  expect(report.round.scoring.costRole).toBe("feasibility-only");
  expect(report.round.scoring.normalizedWeights.quality).toBeCloseTo(4 / 7);
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("três grupos da equipe trazem cinco nomes exatos, câmbio explícito e Maripán do próprio Inter", async ({
  page,
}, info) => {
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Centroavante · Alerrandro", exact: true })
    .click();
  const table = page.locator(".poc-data tbody");
  await expect(table.locator("tr")).toHaveCount(5);
  for (const name of [
    "Sanabria",
    "Alex Arce",
    "Pedro Raul",
    "Alerrandro",
    "Mikael",
  ])
    await expect(
      page.getByLabel(`Incluir ${name} no estudo`, { exact: true }),
    ).toBeChecked();
  await expect(
    page.getByLabel("Incluir Perotti no estudo", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Orçamento da prova de conceito", { exact: true }),
  ).toHaveValue("15");
  const convert = page.getByRole("button", {
    name: "Aplicar hipótese de € 5,6 mi de Alex Arce",
    exact: true,
  });
  await expect(convert).toBeDisabled();
  await page.getByLabel("Câmbio EUR BRL do estudo", { exact: true }).fill("6");
  await convert.click();
  await expect(
    page.getByLabel("Taxa de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("33.6");
  await expect(
    page.getByLabel("Despesas de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("");
  await expect(
    page.getByLabel("Disponibilidade de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("unknown");
  await expect(
    page.getByLabel("Avaliação esportiva de Alex Arce no estudo", {
      exact: true,
    }),
  ).toHaveValue("");
  await page
    .getByRole("button", { name: "Meio · reserva de Thiago Maia", exact: true })
    .click();
  await expect(table.locator("tr")).toHaveCount(5);
  for (const name of [
    "Eric Ramires",
    "Bruno Henrique",
    "Crystopher",
    "Thiago Maia",
    "Agustín Almendra",
  ])
    await expect(
      page.getByLabel(`Incluir ${name} no estudo`, { exact: true }),
    ).toBeChecked();
  await expect(page.locator(".poc-scouting")).toContainText("Cerro Porteño");
  await page
    .getByRole("button", { name: "Zaga · sucessão de Mercado", exact: true })
    .click();
  await expect(table.locator("tr")).toHaveCount(5);
  for (const name of [
    "Messias",
    "João Basso",
    "Maripán",
    "Lyanco",
    "João Marcelo",
  ])
    await expect(
      page.getByLabel(`Incluir ${name} no estudo`, { exact: true }),
    ).toBeChecked();
  await expect(
    page.getByLabel("Incluir Mercado no estudo", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Taxa de Maripán no estudo", { exact: true }),
  ).toHaveCount(0);
  await expect(
    table.locator("tr").filter({ hasText: "Maripán" }),
  ).toContainText("Elenco próprio · 0");
  await page
    .getByRole("button", { name: "Centroavante · Alerrandro", exact: true })
    .click();
  await expect(
    page.getByLabel("Taxa de Alex Arce no estudo", { exact: true }),
  ).toHaveValue("33.6");
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Centroavante · Alerrandro",
      exact: true,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByLabel("Câmbio EUR BRL do estudo", { exact: true }),
  ).toHaveValue("6");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .locator(".poc-study-picker")
    .screenshot({ path: `.tmp/grupos-${info.project.name}.png` });
});

test("rodada de reserva não recomenda o titular a si mesmo e exporta os seis cenários com as premissas", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const draft = initialPocStudy("midfield");
  draft.analyst = "Analista A sintético";
  for (const id of draft.selected)
    draft.inputs[id] = {
      ...draft.inputs[id],
      tactical: 7,
      quality: 7,
      project: 7,
      fee: 4,
      extras: 1,
      note: "Fixture sintética exclusiva dos testes, não representa avaliação ou preço real.",
      availability: {
        status: "hypothesis",
        checkedOn: todayInBrazil(),
        source: "",
        note: "Hipótese exclusiva do teste de software.",
      },
    };
  draft.inputs["inter-thiago-maia"].tactical =
    draft.inputs["inter-thiago-maia"].quality =
    draft.inputs["inter-thiago-maia"].project =
      10;
  await page.addInitScript((draft) => {
    const base = "mercado-em-campo:poc:v1:guest:inter";
    localStorage.setItem(base + ":study:midfield", JSON.stringify(draft));
    localStorage.setItem(base + ":active-study", "midfield");
  }, draft);
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await page
    .getByLabel("Avaliador independente do estudo", { exact: true })
    .fill("Avaliador B sintético");
  for (const s of pocCases(draft)) {
    await expect(
      page
        .getByLabel(`Escolha da equipe em ${s.label}`, { exact: true })
        .locator('option[value="inter-thiago-maia"]'),
    ).toBeDisabled();
    await page
      .getByLabel(`Escolha da equipe em ${s.label}`, { exact: true })
      .selectOption("inter-bruno-henrique");
    await page
      .getByLabel(`Justificativa da equipe em ${s.label}`, { exact: true })
      .fill("Escolha sintética exclusiva do teste.");
  }
  await page
    .getByLabel(
      "Registrei estas escolhas antes de consultar o ranking desta rodada.",
    )
    .check();
  await page
    .getByRole("button", {
      name: "Registrar rodada e revelar resultados",
      exact: true,
    })
    .click();
  await expect(page.locator(".poc-metrics").first()).toContainText("6/6");
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório da rodada", exact: true })
    .click();
  const report = JSON.parse(
    await readFile((await (await downloading).path())!, "utf8"),
  );
  expect(report.method).toBe("recomendacao-esportiva-v5");
  expect(report.round.context.slot).toBe("dm");
  expect(report.round.study.referenceOnly).toBe(true);
  expect(report.round.study.targetId).toBe("inter-thiago-maia");
  expect(report.round.config.budget).toBe(15);
  expect(
    report.round.cases.find((s: { id: string }) => s.id === "budget").budget,
  ).toBe(40);
  expect(
    report.round.cases.every(
      (s: { topIds: string[] }) => !s.topIds.includes("inter-thiago-maia"),
    ),
  ).toBe(true);
});

test("posição filtra candidatos, mostra critérios adequados e preserva rascunhos separados inclusive após recarregar", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await page
    .getByLabel("Avaliação esportiva de Alerrandro no estudo", { exact: true })
    .fill("7");
  const position = page.getByLabel("Posição do estudo piloto", { exact: true });
  await position.selectOption("cm1");
  await expect(page.locator(".poc-position-guide")).toContainText(
    "Chances criadas",
  );
  await expect(page.locator(".poc-scouting")).toContainText("Crystopher · CRB");
  await expect(page.locator(".poc-scouting")).toContainText(
    "todas as competições",
  );
  await expect(
    page.getByLabel("Incluir Alerrandro no estudo", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByLabel("Avaliação esportiva de Crystopher no estudo", { exact: true })
    .fill("8");
  await page
    .getByLabel("Orçamento da prova de conceito", { exact: true })
    .fill("12");
  await position.selectOption("dm");
  await expect(page.locator(".poc-position-guide")).toContainText(
    "Recuperações e interceptações",
  );
  await expect(
    page.getByLabel("Avaliação esportiva de Crystopher no estudo", {
      exact: true,
    }),
  ).toHaveValue("");
  await position.selectOption("cb1");
  await expect(page.locator(".poc-position-guide")).toContainText(
    "Duelos aéreos",
  );
  await expect(page.locator(".poc-scouting")).toContainText(
    "João Basso · Cuiabá",
  );
  await expect(
    page.getByLabel("Incluir Crystopher no estudo", { exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByLabel("Taxa de João Basso no estudo", { exact: true }),
  ).toHaveValue("");
  await expect(
    page.getByLabel("Disponibilidade de João Basso no estudo", { exact: true }),
  ).toHaveValue("unknown");
  await page
    .getByLabel("Avaliação esportiva de João Basso no estudo", { exact: true })
    .fill("6");
  await position.selectOption("cm1");
  await expect(
    page.getByLabel("Avaliação esportiva de Crystopher no estudo", {
      exact: true,
    }),
  ).toHaveValue("8");
  await expect(
    page.getByLabel("Orçamento da prova de conceito", { exact: true }),
  ).toHaveValue("12");
  await page.reload();
  await expect(position).toHaveValue("cm1");
  await expect(
    page.getByLabel("Avaliação esportiva de Crystopher no estudo", {
      exact: true,
    }),
  ).toHaveValue("8");
  await position.selectOption("st");
  await expect(
    page.getByLabel("Avaliação esportiva de Alerrandro no estudo", {
      exact: true,
    }),
  ).toHaveValue("7");
  await expect(
    page.getByLabel("Orçamento da prova de conceito", { exact: true }),
  ).toHaveValue("15");
  await position.selectOption("cb1");
  await expect(
    page.getByLabel("Avaliação esportiva de João Basso no estudo", {
      exact: true,
    }),
  ).toHaveValue("6");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("Série B entra na PoC com fontes e referência histórica sem inventar notas, despesas ou disponibilidade", async ({
  page,
}, info) => {
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await expect(page.locator(".poc-scouting")).toContainText("Mikael · CRB");
  await expect(page.locator(".poc-scouting")).toContainText("Perotti · Sport");
  await expect(page.locator(".poc-scouting")).toContainText("28/07/2026");
  await page
    .getByLabel("Orçamento da prova de conceito", { exact: true })
    .fill("160");
  await page
    .getByRole("button", {
      name: "Usar grupo de cinco com Série B",
      exact: true,
    })
    .click();
  await expect(
    page.getByLabel("Orçamento da prova de conceito", { exact: true }),
  ).toHaveValue("15");
  await expect(
    page.getByLabel("Incluir Mikael no estudo", { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel("Incluir Perotti no estudo", { exact: true }),
  ).toBeChecked();
  await expect(
    page.getByLabel("Taxa de Mikael no estudo", { exact: true }),
  ).toHaveValue("");
  await page
    .getByRole("button", {
      name: "Usar R$ 11,6 mi como hipótese de taxa",
      exact: true,
    })
    .click();
  await expect(
    page.getByLabel("Taxa de Mikael no estudo", { exact: true }),
  ).toHaveValue("11.6");
  await expect(
    page.getByLabel("Despesas de Mikael no estudo", { exact: true }),
  ).toHaveValue("");
  await expect(
    page.getByLabel("Avaliação esportiva de Mikael no estudo", { exact: true }),
  ).toHaveValue("");
  await expect(
    page.getByLabel("Disponibilidade de Mikael no estudo", { exact: true }),
  ).toHaveValue("unknown");
  await expect(
    page.getByLabel("Taxa de Perotti no estudo", { exact: true }),
  ).toHaveValue("");
  await page
    .getByLabel("Avaliação esportiva de Alerrandro no estudo", { exact: true })
    .fill("7");
  await page
    .getByRole("button", {
      name: "Usar grupo de cinco com Série B",
      exact: true,
    })
    .click();
  await expect(
    page.getByLabel("Avaliação esportiva de Alerrandro no estudo", {
      exact: true,
    }),
  ).toHaveValue("7");
  await expect(
    page.getByLabel("Taxa de Mikael no estudo", { exact: true }),
  ).toHaveValue("11.6");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("disponibilidade migra o estudo antigo, bloqueia negociação em todos os cenários e preserva o relatório", async ({
  page,
}, info) => {
  const draft = initialPoc();
  draft.selected = [
    "inter-alerrandro",
    "inter-sanabria",
    "gremio-carlos-vinicius",
    "palmeiras-vitor-roque",
    "palmeiras-lopez",
  ];
  draft.analyst = "Pessoa A – fixture de migração";
  const values = {
    "inter-alerrandro": [6, 6, 6, null, null],
    "inter-sanabria": [7, 7, 7, null, null],
    "gremio-carlos-vinicius": [10, 10, 10, 0, 0],
    "palmeiras-vitor-roque": [10, 10, 10, 25, 0],
    "palmeiras-lopez": [10, 10, 10, 10, 0],
  } as const;
  for (const [id, [tactical, quality, project, fee, extras]] of Object.entries(
    values,
  )) {
    draft.inputs[id] = {
      tactical,
      quality,
      project,
      fee,
      extras,
      note: "Fixture sintética anterior à disponibilidade.",
      source: "",
    };
  }
  await page.addInitScript((c) => {
    if (!localStorage.getItem("mercado-em-campo:poc:v1:guest:inter"))
      localStorage.setItem(
        "mercado-em-campo:poc:v1:guest:inter",
        JSON.stringify(c),
      );
  }, draft);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await expect(
    page.getByLabel("Avaliação esportiva de Carlos Vinícius no estudo", {
      exact: true,
    }),
  ).toHaveValue("10");
  await expect(
    page.getByLabel("Taxa de Carlos Vinícius no estudo", { exact: true }),
  ).toHaveValue("0");
  await expect(
    page.getByLabel("Disponibilidade de Carlos Vinícius no estudo", {
      exact: true,
    }),
  ).toHaveValue("negotiating");
  await page
    .getByLabel("Data da disponibilidade de Carlos Vinícius", { exact: true })
    .fill(todayInBrazil());
  for (const name of ["Vitor Roque", "López"]) {
    await page
      .getByLabel(`Disponibilidade de ${name} no estudo`, { exact: true })
      .selectOption("hypothesis");
    await page
      .getByLabel(`Motivo da disponibilidade de ${name}`, { exact: true })
      .fill("Hipótese sintética de negociabilidade do teste.");
  }
  const source = page.getByLabel("Fonte da disponibilidade de Vitor Roque", {
    exact: true,
  });
  await source.fill("h");
  await expect(
    page.getByRole("button", { name: "Registrar rodada e revelar resultados" }),
  ).toBeDisabled();
  await source.pressSequentially("ttps://example.org/test-only");
  await expect(
    page.getByRole("button", { name: "Registrar rodada e revelar resultados" }),
  ).toBeEnabled();
  await page
    .getByLabel("Avaliador independente do estudo", { exact: true })
    .fill("Pessoa B – fixture de migração");
  for (const label of [
    "Cenário inicial",
    "Sem orçamento para contratar",
    "Mais orçamento",
    "Uma vaga extra de estrangeiro",
    "Prioridade ao encaixe tático",
  ]) {
    await page
      .getByLabel(`Escolha da equipe em ${label}`, { exact: true })
      .selectOption("inter-alerrandro");
    await page
      .getByLabel(`Justificativa da equipe em ${label}`, { exact: true })
      .fill(
        "Fixture: prefiro manter e analisar a divergência sem omitir dados de mercado.",
      );
  }
  await page
    .getByLabel(
      "Registrei estas escolhas antes de consultar o ranking desta rodada.",
    )
    .check();
  await page
    .getByRole("button", { name: "Registrar rodada e revelar resultados" })
    .click();
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório da rodada" })
    .click();
  const file = await downloading;
  const report = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(report.method).toBe("recomendacao-esportiva-v5");
  for (const scenario of report.round.cases) {
    expect(scenario.topIds).not.toContain("gremio-carlos-vinicius");
    expect(
      scenario.rows.find((r: any) => r.id === "gremio-carlos-vinicius")
        .reasons[0],
    ).toContain("negociação");
  }
  await expect(
    page
      .locator(".poc-results tbody tr")
      .filter({ hasText: "Carlos Vinícius" }),
  ).toContainText("Não classificado");
  await page.reload();
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Baixar última rodada salva",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Disponibilidade de Carlos Vinícius no estudo", {
      exact: true,
    }),
  ).toHaveValue("negotiating");
  expect(errors).toEqual([]);
});

test("estudo piloto registra escolhas prévias, explica restrições e exporta uma rodada reproduzível", async ({
  page,
}, info) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await guest(page);
  const original = await page.evaluate(() =>
    localStorage.getItem("mercado-em-campo:v1:guest"),
  );
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Uma recomendação que dá para explicar.",
    }),
  ).toBeVisible();
  await expect(page.locator(".poc-results")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Registrar rodada e revelar resultados" }),
  ).toBeDisabled();
  await page
    .getByLabel("Responsável pelas avaliações do estudo", { exact: true })
    .fill("Pessoa A – fixture");
  const fixtures = [
    ["Alerrandro", 6, 6, 6, null, null],
    ["Sanabria", 7, 7, 7, null, null],
    ["Carlos Vinícius", 8, 8, 7, 4, 1],
    ["Vitor Roque", 10, 10, 10, 25, 0],
    ["López", 10, 10, 10, 10, 0],
  ] as const;
  for (const name of ["Braithwaite", "Mikael", "Perotti"])
    await page
      .getByLabel(`Incluir ${name} no estudo`, { exact: true })
      .uncheck();
  for (const name of ["Carlos Vinícius", "Vitor Roque", "López"])
    await page.getByLabel(`Incluir ${name} no estudo`, { exact: true }).check();
  for (const name of ["Carlos Vinícius", "Vitor Roque", "López"]) {
    await page
      .getByLabel(`Disponibilidade de ${name} no estudo`, { exact: true })
      .selectOption("hypothesis");
    await page
      .getByLabel(`Motivo da disponibilidade de ${name}`, { exact: true })
      .fill(
        "Hipótese sintética exclusiva dos testes de software, não é situação real de mercado.",
      );
  }
  for (const [name, tactical, quality, project, fee, extras] of fixtures) {
    for (const [label, value] of [
      ["Encaixe na função", tactical],
      ["Avaliação esportiva", quality],
      ["Adequação ao projeto", project],
    ] as const)
      await page
        .getByLabel(`${label} de ${name} no estudo`, { exact: true })
        .fill(String(value));
    if (fee !== null) {
      await page
        .getByLabel(`Taxa de ${name} no estudo`, { exact: true })
        .fill(String(fee));
      await page
        .getByLabel(`Despesas de ${name} no estudo`, { exact: true })
        .fill(String(extras));
    }
    await page
      .getByLabel(`Argumentos de ${name} no estudo`, { exact: true })
      .fill(
        "Dados sintéticos exclusivos do teste de navegação; não são avaliações reais.",
      );
  }
  await expect(
    page.getByRole("button", { name: "Registrar rodada e revelar resultados" }),
  ).toBeEnabled();
  await page
    .getByLabel("Avaliador independente do estudo", { exact: true })
    .fill("Pessoa B – fixture");
  const choices = [
    ["Cenário inicial", "gremio-carlos-vinicius"],
    ["Sem orçamento para contratar", "inter-alerrandro"],
    ["Mais orçamento", "palmeiras-vitor-roque"],
    ["Uma vaga extra de estrangeiro", "palmeiras-lopez"],
    ["Prioridade ao encaixe tático", "gremio-carlos-vinicius"],
  ];
  for (const [label, id] of choices) {
    await page
      .getByLabel(`Escolha da equipe em ${label}`, { exact: true })
      .selectOption(id);
    await page
      .getByLabel(`Justificativa da equipe em ${label}`, { exact: true })
      .fill("Fixture: escolha prevista pelas regras do cenário.");
  }
  await page
    .getByLabel(
      "Registrei estas escolhas antes de consultar o ranking desta rodada.",
    )
    .check();
  await page
    .getByRole("button", { name: "Registrar rodada e revelar resultados" })
    .click();
  await expect(page.locator(".poc-results")).toBeVisible();
  await expect(page.locator(".poc-metrics").first()).toContainText("5/5");
  await expect(page.locator(".poc-comparisons")).toContainText("Vitor Roque");
  await page
    .getByLabel("Cenário detalhado do estudo", { exact: true })
    .selectOption("zero");
  const blocked = page
    .locator(".poc-results tbody tr")
    .filter({ hasText: "Carlos Vinícius" });
  await expect(blocked).toContainText("Acima do orçamento");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  const downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório da rodada" })
    .click();
  const download = await downloading;
  const report = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(report.method).toBe("recomendacao-esportiva-v5");
  expect(report.summary.agreement).toBe(5);
  expect(report.round.config.selected).toHaveLength(5);
  expect(report.round.cases[0].topIds).toEqual(["gremio-carlos-vinicius"]);
  expect(
    await page.evaluate(() =>
      localStorage.getItem("mercado-em-campo:v1:guest"),
    ),
  ).toBe(original);
  await page
    .getByLabel("Peso de Encaixe na função no estudo", { exact: true })
    .fill("35");
  await expect(page.locator(".poc-results")).toHaveCount(0);
  await expect(
    page.getByLabel("Escolha da equipe em Cenário inicial", { exact: true }),
  ).toHaveValue("");
  await page.reload();
  await nav(page, info)
    .getByRole("button", { name: "Estudo piloto", exact: true })
    .click();
  await expect(
    page.getByLabel("Encaixe na função de Carlos Vinícius no estudo", {
      exact: true,
    }),
  ).toHaveValue("8");
  await expect(
    page.getByLabel("Peso de Encaixe na função no estudo", { exact: true }),
  ).toHaveValue("35");
  expect(errors).toEqual([]);
});

test("piloto gratuito calcula em lote, mostra evidências e preserva o cenário", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await guest(page);
  const original = await page.evaluate(() =>
    localStorage.getItem("mercado-em-campo:v1:guest"),
  );
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await expect(
    page.getByRole("tab", { name: "Automático grátis", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".free-source")).toContainText("06/07/2026");
  await expect(page.locator(".free-source")).toContainText(
    "pausou as atualizações",
  );
  await expect(page.locator(".free-caveat")).toContainText("não altera custos");
  await expect(page.locator(".free-caveat")).toContainText("53,5%");
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  await page
    .getByLabel("Buscar jogador na base gratuita")
    .fill("Carlos Vinicius");
  await expect(page.locator(".free-catalog tbody tr")).toHaveCount(1);
  await expect(page.locator(".free-catalog tbody")).toContainText("€");
  await page
    .getByRole("button", {
      name: "Ver comparáveis de Carlos Vinícius",
      exact: true,
    })
    .click();
  await expect(page.locator(".free-evidence")).toBeInViewport();
  await expect(page.locator(".free-deals article")).toHaveCount(15);
  await expect(page.locator(".free-deals")).not.toContainText(
    "Carlos Vinícius",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator(".free-method summary").click();
  await expect(page.locator(".free-method")).toContainText("59 de 60");
  expect(
    await page.evaluate(() =>
      localStorage.getItem("mercado-em-campo:v1:guest"),
    ),
  ).toBe(original);
  expect(errors).toEqual([]);
});

test("fonte gratuita consulta automaticamente com progresso e mantém cópia salva se API falhar", async ({
  page,
}, info) => {
  await guest(page);
  let calls = 0;
  const feed = {
    data: freeData,
    refreshing: false,
    lastAttempt: freeData.retrievedAt,
    error: null,
  };
  await page.route("**/api/free-data", async (route) => {
    calls++;
    await route.fulfill({ json: { ...feed, refreshing: calls <= 2 } });
  });
  await page.route("**/api/free-data/refresh", async (route) => {
    await route.fulfill({
      json: { ...feed, error: "Fonte indisponível; base preservada." },
    });
  });
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await expect.poll(() => calls, { timeout: 10000 }).toBeGreaterThanOrEqual(3);
  await expect(
    page.getByRole("button", { name: "Atualizar fonte gratuita", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Atualizar fonte gratuita", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Fonte indisponível" }),
  ).toBeVisible();
  await expect(page.locator(".free-catalog tbody tr")).toHaveCount(88);
  await nav(page, info)
    .getByRole("button", { name: "Escalação", exact: true })
    .click();
  await page.route("**/api/free-data", (route) => route.abort());
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "cópia salva" }),
  ).toBeVisible();
  await expect(page.locator(".free-catalog tbody tr")).toHaveCount(88);
});

test("link direto e atalho da escalação abrem o estudo piloto após entrar", async ({
  page,
}, info) => {
  await page.goto("/#estudo-piloto");
  await page
    .getByRole("button", { name: "Entrar como convidado", exact: true })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Uma recomendação que dá para explicar.",
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Uma recomendação que dá para explicar.",
      exact: true,
    }),
  ).toBeVisible();
  await nav(page, info)
    .getByRole("button", { name: "Escalação", exact: true })
    .click();
  await expect(page).not.toHaveURL(/#estudo-piloto/);
  await page
    .getByRole("button", { name: "Abrir Estudo piloto", exact: true })
    .click();
  await expect(page).toHaveURL(/#estudo-piloto$/);
  await expect(
    page.getByRole("heading", {
      name: "Uma recomendação que dá para explicar.",
      exact: true,
    }),
  ).toBeVisible();
});

async function guest(page: Page, scenario?: AppState) {
  if (scenario)
    await page.addInitScript((state) => {
      if (!localStorage.getItem("mercado-em-campo:v1:guest"))
        localStorage.setItem(
          "mercado-em-campo:v1:guest",
          JSON.stringify(state),
        );
    }, scenario);
  await page.goto("/");
  await page.getByRole("button", { name: "Entrar como convidado" }).click();
  await expect(
    page.getByRole("heading", { name: "Seu time, sua estratégia." }),
  ).toBeVisible();
}
async function podium(page: Page) {
  if (await page.locator(".recommendations-panel").isVisible()) return;
  if (await page.locator(".player-profile-page").isVisible()) {
    await page
      .getByRole("button", { name: "Buscar substituto no mercado" })
      .click();
    return;
  }
  await page.locator('.pitch-player[aria-pressed="true"]').click();
  await page
    .getByRole("button", { name: /^Trocar por alguém do mercado/ })
    .click();
}
async function field(page: Page) {
  const back = page.getByRole("button", {
    name: "Voltar para a escalação",
    exact: true,
  });
  if (await back.isVisible()) await back.click();
}
function nav(page: Page, info: TestInfo) {
  return page.getByRole("navigation", {
    name:
      info.project.name === "mobile"
        ? "Navegação no celular"
        : "Navegação principal",
  });
}

test("importação em lote e avaliação em tabela salvam vários jogadores sem perfis individuais", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await page
    .getByRole("tab", { name: "Valores externos", exact: true })
    .click();
  await page.getByRole("button", { name: "Importar vários jogadores" }).click();
  await page
    .getByLabel("Dados da planilha", { exact: true })
    .fill("jogador;valor\nCarlos Vinicius;20\nVitor Roque;30\nDesconhecido;99");
  await page
    .getByLabel("Data comum da avaliação", { exact: true })
    .fill("2026-11-15");
  await page
    .getByLabel("Fonte comum dos valores", { exact: true })
    .fill("https://example.org/bulk-test-only");
  await page
    .getByLabel("Condições comuns da avaliação", { exact: true })
    .fill("Fixture sintética dos testes, sem cotação real.");
  await page
    .getByRole("button", { name: "Conferir importação", exact: true })
    .click();
  await expect(page.locator(".bulk-preview")).toContainText(
    "3 linhas · 2 válidas · 2 selecionadas",
  );
  await expect(
    page.getByLabel("Selecionar linha 4", { exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Aplicar 2 linhas", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "2 linhas aplicadas" }),
  ).toBeVisible();
  const snapshot = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mercado-em-campo:v1:guest")!),
  );
  expect(Object.keys(snapshot.recommendation.references)).toHaveLength(2);
  expect(Object.keys(snapshot.recommendation.plans)).toHaveLength(0);
  expect(
    snapshot.recommendation.references["gremio-carlos-vinicius"],
  ).toMatchObject({ low: 20, entry: "import", provider: "Outro" });
  const budget = snapshot.budget;
  await page
    .getByRole("button", { name: "Avaliar em tabela", exact: true })
    .click();
  await page
    .getByLabel("Vaga da avaliação em lote", { exact: true })
    .selectOption("st");
  await page
    .getByLabel("Modo da avaliação em lote", { exact: true })
    .selectOption("opinion");
  await page
    .getByLabel("Avaliação da equipe de Carlos Vinícius", { exact: true })
    .fill("9");
  await page
    .getByLabel("Avaliação da equipe de Vitor Roque", { exact: true })
    .fill("8");
  await page
    .getByLabel("Justificativa da avaliação em lote", { exact: true })
    .fill(
      "A equipe avaliou os candidatos nesta vaga. Dados sintéticos de teste.",
    );
  await page
    .getByRole("button", { name: "Salvar 2 avaliações", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Avaliações em lote salvas" }),
  ).toBeVisible();
  const rows = page.locator(".bulk-assessment tbody tr");
  await expect(rows.filter({ hasText: "Carlos Vinícius" })).toContainText(
    "9,0",
  );
  await expect(rows.filter({ hasText: "Vitor Roque" })).toContainText("8,0");
  await page.reload();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mercado-em-campo:v1:guest")!),
  );
  expect(saved.recommendation.policy.weights).toMatchObject({
    opinion: 100,
    financial: 0,
  });
  expect(
    Object.values(saved.recommendation.assessments)
      .map((a: any) => a.opinion)
      .sort(),
  ).toEqual([8, 9]);
  expect(Object.keys(saved.recommendation.references)).toHaveLength(2);
  expect(saved.budget).toBe(budget);
  expect(errors).toEqual([]);
});

test("modelo vazio, upload TSV e prévia paginada funcionam em telas estreitas", async ({
  page,
}, info) => {
  await guest(page);
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await page.getByRole("tab", { name: "Em lote", exact: true }).click();
  await page.getByLabel("Escopo do modelo CSV").selectOption("all");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar modelo vazio" }).click();
  const download = await downloading;
  const template = await readFile((await download.path())!, "utf8");
  expect(template).toContain('"id";"jogador";"clube";"valor"');
  expect(
    template
      .split("\r\n")
      .slice(1)
      .every((line) => line.endsWith(';""')),
  ).toBe(true);
  const real = players.filter((p) => p.real);
  const tsv = "id\tvalor\n" + real.map((p) => `${p.id}\t20`).join("\n");
  await page.getByLabel("Importar planilha de referências").setInputFiles({
    name: "test-only.tsv",
    mimeType: "text/tab-separated-values",
    buffer: Buffer.from(tsv),
  });
  await page
    .getByLabel("Data comum da avaliação", { exact: true })
    .fill("2026-11-15");
  await page
    .getByLabel("Fonte comum dos valores", { exact: true })
    .fill("https://example.org/bulk-test-only");
  await page
    .getByRole("button", { name: "Conferir importação", exact: true })
    .click();
  await expect(page.locator(".bulk-preview tbody tr")).toHaveCount(25);
  await page
    .getByRole("button", { name: "Próxima página", exact: true })
    .click();
  await expect(page.locator(".bulk-pagination")).toContainText("Página 2");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page
    .getByLabel("Data comum da avaliação", { exact: true })
    .fill("2026-11-14");
  await expect(page.locator(".bulk-preview")).toHaveCount(0);
});

test("orçamento e estrangeiros recalculam o pódio e persistem", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await guest(page, initialState());
  await podium(page);
  await expect(page.locator(".candidate").first()).toContainText(
    "Arthur Nunes",
  );
  await expect(page.locator(".blocked-list")).toContainText("Tomás Acosta");
  await page.getByRole("button", { name: "Ajustar cenário" }).click();
  await page.getByLabel("Orçamento disponível em milhões de reais").fill("0");
  await page.getByRole("button", { name: "Atualizar cenário" }).click();
  await expect(page.locator(".recommendation-summary")).toContainText(
    "Manter é a melhor jogada",
  );
  await page.getByRole("button", { name: "Ajustar cenário" }).click();
  await page.getByLabel("Orçamento disponível em milhões de reais").fill("15");
  await page.getByLabel("Limite de estrangeiros", { exact: true }).fill("4");
  await page.getByRole("button", { name: "Atualizar cenário" }).click();
  await expect(page.locator(".candidate").first()).toContainText(
    "Tomás Acosta",
  );
  await page.reload();
  await podium(page);
  await expect(page.locator(".candidate").first()).toContainText(
    "Tomás Acosta",
  );
  expect(errors).toEqual([]);
});

test("avaliação altera pódio, mantém custo separado e exporta", async ({
  page,
}) => {
  await guest(page, initialState());
  await podium(page);
  await page
    .getByRole("button", { name: "Avaliar Henrique Lima", exact: true })
    .click();
  await page.getByRole("spinbutton", { name: "Sua nota" }).fill("10");
  await page.getByRole("spinbutton", { name: "Nosso valor" }).fill("25");
  await page.getByLabel("Quem está avaliando?").fill("Equipe de análise");
  await page
    .getByLabel("Justificativa", { exact: true })
    .fill("Bom desempenho e potencial de crescimento.");
  await page.getByRole("button", { name: "Salvar avaliação" }).click();
  await expect(page.locator(".candidate").first()).toContainText(
    "Henrique Lima",
  );
  await page.reload();
  await podium(page);
  await expect(page.locator(".candidate").first()).toContainText(
    "Henrique Lima",
  );
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mercado-em-campo:v1:guest")!),
  );
  expect(stored.evaluations.p10.marketValue).toBe(25);
  expect(stored.budget).toBe(15);
  if (await page.getByRole("button", { name: "Abrir navegação" }).isVisible())
    await page.getByRole("button", { name: "Abrir navegação" }).click();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar cenário", exact: true })
    .click();
  expect((await download).suggestedFilename()).toBe(
    "mercado-em-campo-simulacao.json",
  );
});

test("contratação atualiza saldo e envia o atleta substituído ao banco", async ({
  page,
}) => {
  await guest(page, initialState());
  await podium(page);
  await page
    .locator(".candidate")
    .first()
    .getByRole("button", { name: "Simular troca" })
    .click();
  await expect(page.getByRole("dialog")).toContainText("R$ 3 mi");
  await page.getByRole("button", { name: "Confirmar simulação" }).click();
  await expect(page.locator(".lineup-panel")).toBeVisible();
  await expect(page.locator(".recommendations-panel")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Selecionar Arthur Nunes, Centroavante" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".bench-list")).toContainText("Henrique Lima");
  await expect(page.locator(".history-panel")).toContainText("Henrique Lima");
  await page.reload();
  await expect(page.locator(".metric").first()).toContainText("R$ 3 mi");
});

test("clique abre perfil antes da troca e os retornos sempre mostram o campo", async ({
  page,
}, info) => {
  await guest(page, initialState());
  await expect(page.locator(".recommendations-panel")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Selecionar Henrique Lima, Centroavante" })
    .click();
  await page.getByRole("button", { name: /^Ver perfil/ }).click();
  await expect(
    page.getByRole("heading", { name: "Perfil do jogador", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".player-profile-identity")).toContainText(
    "Henrique Lima",
  );
  await expect(page.locator(".recommendations-panel")).toHaveCount(0);
  await page.screenshot({
    path: `.tmp/${info.project.name}-player-profile.png`,
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Buscar substituto no mercado" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Pódio de substitutos", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Voltar para a escalação", exact: true })
    .click();
  await expect(page.locator(".pitch")).toBeVisible();
  await expect(page.locator(".lineup-panel")).toBeInViewport();
  await podium(page);
  await nav(page, info)
    .getByRole("button", { name: "Escalação", exact: true })
    .click();
  await expect(page.locator(".lineup-panel")).toBeInViewport();
  await expect(page.locator(".recommendations-panel")).toHaveCount(0);
  await podium(page);
  await page
    .locator(".candidate")
    .first()
    .getByRole("button", { name: "Simular troca", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar simulação", exact: true })
    .click();
  await expect(page.locator(".lineup-panel")).toBeInViewport();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Selecionar Arthur Nunes, Centroavante" }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    await page
      .locator(".lineup-panel")
      .evaluate((el) => el.getBoundingClientRect().top),
  ).toBeLessThan(25);
  await nav(page, info)
    .getByRole("button", { name: "Escalação", exact: true })
    .click();
  await expect(page.locator(".pitch")).toBeVisible();
});

test("formação, reservas, vagas abertas, completar e remanejar funcionam", async ({
  page,
}) => {
  await guest(page);
  await page.getByLabel("Formação tática").selectOption("4-5-1");
  await expect(page.locator(".pitch-caption")).toContainText("4-5-1");
  await expect(page.locator(".pitch-player:not(.vacant)")).toHaveCount(11);
  await page.getByLabel("Formação tática").selectOption("4-2-3-1");
  await page
    .getByRole("button", { name: "Selecionar Alerrandro, Centroavante" })
    .click();
  await page.getByRole("button", { name: /^Colocar na reserva/ }).click();
  await field(page);
  await expect(page.locator(".pitch-player.vacant")).toHaveCount(1);
  const reserve = page
    .locator(".bench-card")
    .filter({ has: page.getByRole("button", { name: /Alerrandro/ }) });
  await reserve.getByRole("button", { name: "Escalar", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("R$ 0 mi");
  await page.getByRole("button", { name: "Confirmar simulação" }).click();
  await expect(page.locator(".metric").first()).toContainText("R$ 15 mi");
  await page
    .getByRole("button", { name: "Limpar escalação", exact: true })
    .click();
  await expect(page.locator(".pitch-player.vacant")).toHaveCount(11);
  await page.getByRole("button", { name: "Completar com meu elenco" }).click();
  await expect(page.locator(".pitch-player:not(.vacant)")).toHaveCount(11);
  await page
    .getByRole("button", { name: "Selecionar Juninho, Zagueiro", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Mover para outra posição", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Selecionar Gabriel Mercado, Zagueiro",
      exact: true,
    })
    .click();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mercado-em-campo:v1:guest")!),
  );
  expect(stored.lineup.cb2).toBe("inter-juninho");
  expect(stored.budget).toBe(15);
});

test("notícias usam fontes reais e fornecem referência para avaliação", async ({
  page,
}, info) => {
  await guest(page);
  const navigation = nav(page, info);
  await navigation
    .getByRole("button", { name: "Notícias", exact: true })
    .click();
  await expect(page.locator(".news-card")).toHaveCount(3);
  await page.getByRole("button", { name: "Todas", exact: true }).click();
  await expect(page.locator(".news-card")).toHaveCount(8);
  await page
    .getByRole("button", { name: "Transferências", exact: true })
    .click();
  await expect(page.locator(".news-card")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Ler contexto", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("02/02/2026");
  await expect(
    page.getByRole("link", { name: /Ler matéria completa/ }),
  ).toHaveAttribute("href", /internacional.com.br/);
  await page
    .getByRole("button", { name: "Avaliar Alerrandro", exact: true })
    .click();
  await expect(page.getByLabel("Fonte ou notícia")).toHaveValue(
    /alerrandro-e-apresentado/,
  );
  await page
    .getByLabel("Justificativa", { exact: true })
    .fill("A apresentação fornece contexto para a minha análise.");
  await page.getByRole("spinbutton", { name: "Nosso valor" }).fill("18");
  await page.getByRole("spinbutton", { name: "Sua nota" }).fill("8");
  await page.getByRole("button", { name: "Salvar avaliação" }).click();
  await navigation
    .getByRole("button", { name: "Avaliações", exact: true })
    .click();
  await expect(page.locator(".evaluation-card")).toContainText("Alerrandro");
  await expect(
    page.getByRole("link", { name: "Consultar fonte" }),
  ).toHaveAttribute("href", /alerrandro-e-apresentado/);
});

test("pesquisa de preços mostra fontes, exporta incerteza e registra valor independente", async ({
  page,
}, info) => {
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await page.getByRole("tab", { name: "Estimativas", exact: true }).click();
  await expect(page.locator(".valuation-window")).toContainText(
    "2ª janela de 2026",
  );
  await expect(page.locator(".valuation-window")).toContainText("11/09/2026");
  await page
    .getByLabel("Jogador do piloto")
    .selectOption("flamengo-joaquin-freitas");
  await expect(page.locator(".valuation-result h2")).toHaveText(
    "Ainda sem estimativa",
  );
  await expect(page.locator(".valuation-observation")).toContainText(
    "US$ 7 mi",
  );
  await expect(page.locator(".valuation-observation")).toContainText(
    "80% dos direitos",
  );
  await page.getByRole("button", { name: "Conferir versões e fontes" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Divergência entre fontes",
  );
  await expect(page.getByRole("dialog")).toContainText("US$ 2 mi");
  await expect(
    page
      .getByRole("dialog")
      .getByRole("link", { name: "Abrir documento original" })
      .last(),
  ).toHaveAttribute("href", /\.pdf#page=42$/);
  await page
    .getByRole("button", { name: "Fechar janela", exact: true })
    .click();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar pesquisa", exact: true })
    .click();
  const download = await downloadEvent;
  const exported = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(exported.status).toBe("insufficient");
  expect(exported.rangeBrlMillions).toBeNull();
  expect(exported.window.id).toBe("br-a-2026-2");
  expect(exported.excluded.length).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: "Registrar meu valor", exact: true })
    .click();
  await expect(
    page.getByRole("spinbutton", { name: "Nosso valor" }),
  ).toHaveValue("");
  await expect(page.getByLabel("Fonte ou notícia")).toHaveValue(
    /freitas-celebra-chegada/,
  );
  await page.getByRole("spinbutton", { name: "Nosso valor" }).fill("42");
  await page.getByRole("spinbutton", { name: "Sua nota" }).fill("7");
  await page
    .getByLabel("Justificativa", { exact: true })
    .fill(
      "Minha análise distingue a parcela fixa dos bônus e considera a participação adquirida.",
    );
  await page
    .getByRole("button", { name: "Salvar avaliação", exact: true })
    .click();
  await nav(page, info)
    .getByRole("button", { name: "Avaliações", exact: true })
    .click();
  await expect(page.locator(".evaluation-card")).toContainText(
    "Joaquín Freitas",
  );
  await expect(page.locator(".evaluation-card")).toContainText("R$ 42 mi");
  await nav(page, info)
    .getByRole("button", { name: "Escalação", exact: true })
    .click();
  await expect(page.locator(".metric").first()).toContainText("R$ 15 mi");
});

test("negociações distinguem valor ausente, empréstimo e registros fora do recorte", async ({
  page,
}, info) => {
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Preços MC", exact: true })
    .click();
  await page.getByRole("tab", { name: "Negociações", exact: true }).click();
  await expect(page.locator(".valuation-deal-card")).toHaveCount(28);
  await page.getByLabel("Buscar negociações").fill("Sanabria");
  await expect(page.locator(".valuation-deal-card")).toHaveCount(1);
  await expect(page.locator(".valuation-deal-card")).toContainText(
    "Não divulgado",
  );
  await expect(page.locator(".valuation-deal-card")).not.toContainText("R$ 0");
  await page.getByLabel("Buscar negociações").fill("Gabriel Pereira");
  await expect(page.locator(".valuation-deal-card")).toContainText(
    "Empréstimo",
  );
  await page.getByLabel("Buscar negociações").fill("Chris");
  await expect(page.locator(".valuation-deal-card")).toHaveCount(0);
  await page.getByLabel("Incluir registros fora do recorte").check();
  await expect(page.locator(".valuation-deal-card")).toHaveCount(1);
  await expect(page.locator(".valuation-deal-card")).toContainText(
    "Não divulgado",
  );
  await page.getByRole("tab", { name: "Como calculamos", exact: true }).click();
  await expect(page.locator(".valuation-method")).toContainText(
    "Sem três casos",
  );
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test("mercado busca sem acento, favoritos e layout de 320px", async ({
  page,
}, info) => {
  await guest(page);
  const width = page.viewportSize()!.width;
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `.tmp/${info.project.name}-overview.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  const navigation = nav(page, info);
  await navigation
    .getByRole("button", { name: "Mercado", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Vinicius");
  await page.getByRole("button", { name: "Visualizar tabela" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Adicionar Carlos Vinícius aos favoritos" })
    .click();
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Favoritos", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Carlos Vinícius");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
  if (info.project.name === "mobile") {
    await page.setViewportSize({ width: 320, height: 740 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(320);
  }
});

test("importação valida e confirma antes de substituir o cenário", async ({
  page,
}) => {
  await guest(page);
  const state = { ...initialState("inter"), budget: 0 };
  await page.getByLabel("Importar simulação JSON").setInputFiles({
    name: "cenario.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(state)),
  });
  await expect(page.getByRole("dialog")).toContainText(
    "A importação substitui sua simulação atual",
  );
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.locator(".metric").first()).toContainText("R$ 0 mi");
  await page.getByLabel("Importar simulação JSON").setInputFiles({
    name: "invalido.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schemaVersion":99}'),
  });
  await expect(page.getByRole("status")).toContainText("Arquivo inválido");
  await expect(page.locator(".metric").first()).toContainText("R$ 0 mi");
});

test("mercado combina filtros, paginação e comparação entre buscas", async ({
  page,
}, info) => {
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Mercado", exact: true })
    .click();
  await expect(page.locator(".player-discovery-card")).toHaveCount(12);
  await page.getByRole("button", { name: "Próxima página" }).click();
  await expect(page.locator(".market-result-count")).toContainText("página 2");
  await page.getByRole("button", { name: "Filtros", exact: true }).click();
  await page.getByLabel("Filtrar por clube").selectOption("Palmeiras");
  await page.getByRole("button", { name: "LD", exact: true }).click();
  await page.getByLabel("Idade máxima").fill("25");
  await page.getByLabel("Filtrar por país").selectOption("BR");
  await expect(page.locator(".player-discovery-card")).toHaveCount(1);
  await expect(page.locator(".player-discovery-card")).toContainText(
    "Khellven",
  );
  await page.getByLabel("Custo máximo em milhões").fill("0");
  await expect(
    page.getByRole("heading", { name: "Nenhum jogador com esses critérios." }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Limpar filtros", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Vitor Roque");
  await page
    .getByRole("button", { name: "Comparar Vitor Roque", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Pedro");
  await page
    .getByRole("button", { name: "Comparar Pedro", exact: true })
    .click();
  await page.getByRole("searchbox").fill("");
  await page
    .getByRole("button", { name: /^Comparar / })
    .first()
    .click();
  await page
    .getByRole("button", { name: /^Comparar / })
    .first()
    .click();
  await expect(page.locator(".comparison-notice")).toContainText(
    "Compare até três atletas",
  );
  await expect(page.locator(".comparison-selected > button")).toHaveCount(3);
  await page.locator(".comparison-selected > button").last().click();
  await page.getByRole("button", { name: "Comparar (2)", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Vitor Roque");
  await expect(dialog).toContainText("Pedro");
  await expect(dialog).toContainText("R$ 17,75 mi");
  await expect(dialog).toContainText("Acima do orçamento");
  await dialog
    .getByRole("button", { name: "Ver perfil", exact: true })
    .first()
    .click();
  await expect(page.locator(".player-profile-identity")).toContainText(
    "Vitor Roque",
  );
  await expect(page.locator(".player-profile-page")).toContainText("Palmeiras");
});

test("novos elencos têm titulares, reservas e perfil oficial", async ({
  page,
}, info) => {
  await guest(page, initialState("palmeiras"));
  await expect(page.getByLabel("Elenco em análise")).toHaveValue("palmeiras");
  await expect(page.locator(".pitch-player:not(.vacant)")).toHaveCount(11);
  await expect(page.locator(".bench-card")).toHaveCount(14);
  await page
    .getByRole("button", { name: "Selecionar Vitor Roque, Centroavante" })
    .click();
  await page.getByRole("button", { name: /^Ver perfil/ }).click();
  await expect(page.locator(".player-profile-identity")).toContainText(
    "Vitor Roque",
  );
  await expect(
    page.locator(".player-profile-page a[href*='palmeiras.com.br/jogador']"),
  ).toHaveCount(1);
  await nav(page, info)
    .getByRole("button", { name: "Mercado", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Só opções viáveis", exact: true })
    .click();
  await expect(page.locator(".player-card-status.restricted")).toHaveCount(0);
});

test("referência externa, plano e critérios geram recomendação explicada e respeitam teto salarial", async ({
  page,
}, info) => {
  await guest(page);
  await nav(page, info)
    .getByRole("button", { name: "Mercado", exact: true })
    .click();
  await page.getByRole("searchbox").fill("Carlos Vinicius");
  await page
    .getByRole("button", { name: "Ver perfil de Carlos Vinícius", exact: true })
    .click();
  await expect(page.locator(".contextual-score")).toContainText(
    "Dados pendentes",
  );
  await page
    .getByRole("button", { name: "Cadastrar referência externa", exact: true })
    .click();
  let dialog = page.getByRole("dialog");
  await dialog.getByLabel("Fornecedor", { exact: true }).selectOption("Outro");
  await dialog.locator("input[name=low]").fill("20");
  await dialog.locator("input[name=high]").fill("20");
  await dialog.locator("input[name=asOf]").fill("2026-11-15");
  await dialog
    .getByLabel("Link da avaliação original")
    .fill("https://example.org/qa-reference");
  await dialog
    .getByLabel("Condições consideradas pela fonte")
    .fill(
      "Fixture de teste; não é cotação real. Referência para 100% dos direitos.",
    );
  await dialog
    .getByRole("button", { name: "Salvar referência externa", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Planejar custo e salário", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.locator("input[name=fee]").fill("10");
  await dialog.locator("input[name=extras]").fill("0");
  await dialog.locator("input[name=wage]").fill("300");
  await dialog
    .getByLabel("Justificativa do plano")
    .fill("Hipótese de teste: taxa de dez milhões, sem despesas adicionais.");
  await dialog
    .getByRole("button", { name: "Salvar custo planejado", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Analisar para esta vaga", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  for (const name of ["tactical", "need", "opinion", "project"])
    await dialog.locator(`input[name=${name}]`).fill("8");
  await dialog
    .getByLabel("Argumentos para esta recomendação")
    .fill(
      "Encaixe e prioridade avaliados pela equipe no contexto desta formação.",
    );
  await dialog
    .getByRole("button", { name: "Salvar análise contextual", exact: true })
    .click();
  await expect(page.locator(".contextual-score strong")).toHaveText("8,3");
  await expect(page.locator(".contextual-parts")).toContainText(
    "Relação valor/custo",
  );
  await page
    .getByRole("button", { name: "Voltar para a escalação", exact: true })
    .click();
  await page
    .getByRole("button", {
      name: "Selecionar Alerrandro, Centroavante",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: /^Trocar por alguém do mercado/ })
    .click();
  await expect(page.locator(".candidate").first()).toContainText(
    "Carlos Vinícius",
  );
  await expect(page.locator(".candidate").first()).toContainText("8,3");
  await page
    .getByRole("button", { name: "Critérios da recomendação", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  for (const label of [
    "Necessidade do elenco",
    "Avaliação da equipe",
    "Relação valor/custo",
    "Adequação ao projeto",
  ])
    await dialog.getByLabel(`Peso de ${label}`, { exact: true }).fill("0");
  await dialog
    .getByLabel("Peso de Encaixe tático", { exact: true })
    .fill("100");
  await dialog.locator("input[name=wageCap]").fill("250");
  await dialog
    .getByRole("button", {
      name: "Salvar critérios da recomendação",
      exact: true,
    })
    .click();
  const blocked = page
    .locator(".blocked-player")
    .filter({ hasText: "Carlos Vinícius" });
  await expect(blocked).toContainText("Acima do teto salarial por jogador");
  await blocked.getByRole("button").click();
  await expect(page.locator(".contextual-score strong")).toHaveText("8,0");
  await page
    .getByRole("button", { name: "Planejar custo e salário", exact: true })
    .click();
  dialog = page.getByRole("dialog");
  await dialog.locator("input[name=wage]").fill("200");
  await dialog
    .getByRole("button", { name: "Salvar custo planejado", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Simular contratação", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("Custo planejado");
  await expect(page.getByRole("dialog")).toContainText("R$ 10 mi");
  await page
    .getByRole("button", { name: "Confirmar simulação", exact: true })
    .click();
  await expect(page.locator(".lineup-panel")).toBeInViewport();
  await expect(page.locator(".metric").first()).toContainText("R$ 5 mi");
  await page.reload();
  await expect(
    page.getByRole("button", {
      name: "Selecionar Carlos Vinícius, Centroavante",
      exact: true,
    }),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("mercado-em-campo:v1:guest")!),
  );
  expect(saved.recommendation.references["gremio-carlos-vinicius"].low).toBe(
    20,
  );
  expect(saved.recommendation.policy.weights.tactical).toBe(100);
  expect(
    saved.recommendation.plans["inter|gremio-carlos-vinicius"]
      .monthlyWageThousands,
  ).toBe(200);
});

test("cadastro escolhe o time, configurações persistem e login recupera o cenário", async ({
  page,
}, info) => {
  const email = `qa-${info.project.name}-${Date.now()}@example.com`;
  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await page.getByLabel("Seu nome", { exact: true }).fill("Equipe teste");
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-teste-123");
  await page.getByRole("radio", { name: /Grêmio/ }).check();
  await page
    .getByRole("button", { name: "Criar minha conta", exact: true })
    .click();
  await expect(page.getByLabel("Elenco em análise")).toHaveValue("gremio");
  await page.getByRole("button", { name: "Ajustar cenário" }).click();
  await page.getByLabel("Orçamento disponível em milhões de reais").fill("9");
  await page.getByRole("button", { name: "Atualizar cenário" }).click();
  let navigation = nav(page, info);
  await navigation
    .getByRole("button", { name: "Configurações", exact: true })
    .click();
  await page.getByRole("button", { name: /Minha conta Equipe teste/ }).click();
  await page
    .getByLabel("Time do coração", { exact: true })
    .selectOption("inter");
  await page
    .getByRole("button", { name: "Salvar perfil", exact: true })
    .click();
  await expect(page.locator(".settings-row").first()).toContainText(
    "Internacional",
  );
  await page.getByRole("button", { name: "Usar tema escuro" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("button", { name: "Sair da conta", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Entrar na minha conta", exact: true }),
  ).toBeVisible();
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-errada");
  await page
    .getByRole("button", { name: "Entrar na minha conta", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("incorretos");
  await page.getByLabel("Senha", { exact: true }).fill("senha-teste-123");
  await page
    .getByRole("button", { name: "Entrar na minha conta", exact: true })
    .click();
  await expect(page.getByLabel("Elenco em análise")).toHaveValue("gremio");
  await expect(page.locator(".metric").first()).toContainText("R$ 9 mi");
  navigation = nav(page, info);
  await navigation
    .getByRole("button", { name: "Notícias", exact: true })
    .click();
  await expect(page.locator(".news-card")).toHaveCount(3);
  await expect(page.locator(".news-card").first()).toContainText("Inter");
  await page.reload();
  await expect(page.locator(".metric").first()).toContainText("R$ 9 mi");
});
