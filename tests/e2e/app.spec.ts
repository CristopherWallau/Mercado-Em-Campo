import { test, expect } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { initialState } from "../../src/domain";
import type { AppState } from "../../src/domain";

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
  const tab = page.getByRole("button", { name: /^Pódio ·/ });
  if (await tab.isVisible()) await tab.click();
}
async function field(page: Page) {
  const tab = page.getByRole("button", { name: "Meu time", exact: true });
  if (await tab.isVisible()) await tab.click();
}
function nav(page: Page, info: TestInfo) {
  return page.getByRole("navigation", {
    name:
      info.project.name === "mobile"
        ? "Navegação no celular"
        : "Navegação principal",
  });
}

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
  await field(page);
  await expect(
    page.getByRole("button", { name: "Selecionar Arthur Nunes, Centroavante" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".bench-list")).toContainText("Henrique Lima");
  await expect(page.locator(".history-panel")).toContainText("Henrique Lima");
  await page.reload();
  await expect(page.locator(".metric").first()).toContainText("R$ 3 mi");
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
  await page
    .getByRole("button", { name: "Voltar ao banco", exact: true })
    .click();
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
    .getByRole("button", { name: "Mover no campo", exact: true })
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
  await expect(page.locator(".news-card")).toHaveCount(6);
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
  await page.getByRole("button", { name: "Salvar avaliação" }).click();
  await navigation
    .getByRole("button", { name: "Avaliações", exact: true })
    .click();
  await expect(page.locator(".evaluation-card")).toContainText("Alerrandro");
  await expect(
    page.getByRole("link", { name: "Consultar fonte" }),
  ).toHaveAttribute("href", /alerrandro-e-apresentado/);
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
  await page
    .getByLabel("Importar simulação JSON")
    .setInputFiles({
      name: "cenario.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(state)),
    });
  await expect(page.getByRole("dialog")).toContainText(
    "A importação substitui sua simulação atual",
  );
  await page.getByRole("button", { name: "Confirmar importação" }).click();
  await expect(page.locator(".metric").first()).toContainText("R$ 0 mi");
  await page
    .getByLabel("Importar simulação JSON")
    .setInputFiles({
      name: "invalido.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"schemaVersion":99}'),
    });
  await expect(page.getByRole("status")).toContainText("Arquivo inválido");
  await expect(page.locator(".metric").first()).toContainText("R$ 0 mi");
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
