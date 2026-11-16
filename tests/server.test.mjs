import { test, after } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { createApp } from "../server/app.mjs";
import { initialState } from "../src/domain.ts";
const app = createApp({
  databasePath: resolve(".tmp", `auth-test-${randomUUID()}.sqlite`),
});
await new Promise((resolve) => app.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${app.address().port}`;
after(() => new Promise((resolve) => app.close(resolve)));
async function request(path, method = "GET", body, cookie, origin) {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(origin ? { Origin: origin } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    res,
    data: await res.json(),
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
test("cadastro, sessão, perfil, cenário, senha e logout com isolamento", async () => {
  const account = {
    email: "teste@exemplo.com",
    password: "senha-teste-123",
    name: "Equipe",
    favoriteClub: "inter",
  };
  const signup = await request("/auth/register", "POST", account);
  assert.equal(signup.res.status, 200);
  assert.ok(signup.res.headers.get("set-cookie").includes("HttpOnly"));
  assert.ok(signup.res.headers.get("set-cookie").includes("SameSite=Strict"));
  assert.equal(signup.data.user.favoriteClub, "inter");
  assert.equal(signup.data.user.password_hash, undefined);
  const duplicate = await request("/auth/register", "POST", account);
  assert.equal(duplicate.res.status, 409);
  const wrong = await request("/auth/login", "POST", {
    ...account,
    password: "senha-errada",
  });
  assert.equal(wrong.res.status, 401);
  const me = await request("/auth/me", "GET", null, signup.cookie);
  assert.equal(me.data.user.name, "Equipe");
  const update = await request(
    "/profile",
    "PATCH",
    { name: "Ana", favoriteClub: "gremio" },
    signup.cookie,
  );
  assert.equal(update.data.user.favoriteClub, "gremio");
  const state = initialState("inter");
  state.budget = 0;
  state.recommendation.references["inter-alerrandro"] = {
    provider: "Outro",
    low: 10,
    high: 12,
    currency: "BRL",
    asOf: "2026-11-15",
    source: "https://example.org/fixture",
    rightsPct: 100,
    conditions: "Fixture da API; não é cotação real.",
    rateToBrl: 1,
    fxDate: null,
    fxSource: "",
    updatedAt: "2026-11-15T12:00:00Z",
    entry: "manual",
  };
  const saved = await request("/scenario", "PUT", state, signup.cookie);
  assert.equal(saved.res.status, 200);
  const recovered = await request("/auth/me", "GET", null, signup.cookie);
  assert.equal(recovered.data.scenario.budget, 0);
  assert.equal(
    recovered.data.scenario.recommendation.references["inter-alerrandro"].high,
    12,
  );
  const second = await request("/auth/register", "POST", {
    ...account,
    email: "outro@exemplo.com",
  });
  assert.equal(
    (await request("/auth/me", "GET", null, second.cookie)).data.scenario,
    null,
  );
  const csrf = await request(
    "/profile",
    "PATCH",
    { name: "Ataque", favoriteClub: "inter" },
    signup.cookie,
    "https://external.invalid",
  );
  assert.equal(csrf.res.status, 403);
  assert.equal(
    (await request("/scenario", "PUT", { schemaVersion: 99 }, signup.cookie))
      .res.status,
    400,
  );
  const changed = await request(
    "/password",
    "POST",
    { current: account.password, password: "nova-senha-123" },
    signup.cookie,
  );
  assert.equal(changed.res.status, 200);
  assert.equal(
    (await request("/auth/me", "GET", null, signup.cookie)).data.user,
    null,
  );
  assert.equal((await request("/auth/login", "POST", account)).res.status, 401);
  const logged = await request("/auth/login", "POST", {
    ...account,
    password: "nova-senha-123",
  });
  assert.equal(logged.res.status, 200);
  await request("/auth/logout", "POST", {}, logged.cookie);
  assert.equal(
    (await request("/auth/me", "GET", null, logged.cookie)).data.user,
    null,
  );
});

test("novos clubes podem ser escolhidos no cadastro e no perfil", async () => {
  const signup = await request("/auth/register", "POST", {
    email: "novo-clube@exemplo.com",
    password: "senha-teste-123",
    name: "Torcedor",
    favoriteClub: "palmeiras",
  });
  assert.equal(signup.res.status, 200);
  assert.equal(signup.data.user.favoriteClub, "palmeiras");
  const changed = await request(
    "/profile",
    "PATCH",
    { name: "Torcedor", favoriteClub: "flamengo" },
    signup.cookie,
  );
  assert.equal(changed.res.status, 200);
  assert.equal(changed.data.user.favoriteClub, "flamengo");
  const state = initialState("flamengo");
  assert.equal(
    (await request("/scenario", "PUT", state, signup.cookie)).res.status,
    200,
  );
  assert.equal(
    (await request("/auth/me", "GET", null, signup.cookie)).data.scenario
      .clubId,
    "flamengo",
  );
});
test("valida cadastro e protege rotas sem sessão", async () => {
  assert.equal(
    (await request("/profile", "PATCH", { name: "X", favoriteClub: "inter" }))
      .res.status,
    401,
  );
  assert.equal(
    (
      await request("/auth/register", "POST", {
        email: "bad",
        password: "123",
        name: "X",
        favoriteClub: "inter",
      })
    ).res.status,
    400,
  );
});
