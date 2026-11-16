import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import bundled from "../src/content/free-transfers.json" with { type: "json" };
import { createFreeFeed } from "../server/free-feed.mjs";
import { createApp } from "../server/app.mjs";
const path = () => resolve(".tmp", `free-${randomUUID()}.json`);
test("sincronização automática limita frequência, compartilha consulta e preserva cache quando a fonte falha", async () => {
  let now = new Date("2026-11-20T12:00:00Z");
  let calls = 0,
    release;
  const output = path();
  const next = { ...bundled, retrievedAt: now.toISOString() };
  const feed = createFreeFeed({
    path: output,
    now: () => now,
    download: () => {
      calls++;
      return new Promise((r) => {
        release = r;
      });
    },
  });
  const first = await feed.get();
  assert.equal(first.refreshing, true);
  await feed.get();
  assert.equal(calls, 1);
  const waiting = feed.refresh();
  release(next);
  await waiting;
  const saved = await feed.get();
  assert.equal(saved.refreshing, false);
  assert.equal(saved.data.retrievedAt, next.retrievedAt);
  assert.equal(calls, 1);
  assert.equal(
    JSON.parse(await readFile(output, "utf8")).through,
    bundled.through,
  );
  now = new Date("2026-11-20T13:00:00Z");
  await feed.get();
  assert.equal(calls, 1);
  const failure = createFreeFeed({
    path: output,
    now: () => new Date("2026-11-22T12:00:00Z"),
    download: async () => {
      throw Error("fixture");
    },
  });
  const failing = await failure.refresh();
  assert.match(failing.error, /preservada/);
  assert.equal(failing.data.retrievedAt, next.retrievedAt);
  assert.deepEqual(failing.data.deals, bundled.deals);
});
test("resposta inválida ou cobertura regressiva não substitui o snapshot", async () => {
  for (const data of [
    { bad: true },
    { ...bundled, through: "2020-01-01", deals: [] },
  ]) {
    const feed = createFreeFeed({
      path: path(),
      now: () => new Date("2026-11-22T12:00:00Z"),
      download: async () => data,
    });
    const result = await feed.refresh();
    assert.ok(result.error);
    assert.equal(result.data.through, bundled.through);
    assert.equal(result.data.deals.length, bundled.deals.length);
  }
});
test("API gratuita atende convidado e protege atualização contra origem externa", async () => {
  let refreshed = 0;
  const app = createApp({
    databasePath: resolve(".tmp", `free-api-${randomUUID()}.sqlite`),
    freeFeed: {
      get: async () => ({ data: bundled }),
      refresh: async () => {
        refreshed++;
        return { data: bundled };
      },
    },
  });
  await new Promise((r) => app.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${app.address().port}`;
  try {
    const get = await fetch(base + "/api/free-data");
    assert.equal(get.status, 200);
    assert.equal((await get.json()).data.through, bundled.through);
    const evil = await fetch(base + "/api/free-data/refresh", {
      method: "POST",
      headers: { Origin: "https://example.org" },
    });
    assert.equal(evil.status, 403);
    assert.equal(refreshed, 0);
    const ok = await fetch(base + "/api/free-data/refresh", { method: "POST" });
    assert.equal(ok.status, 200);
    assert.equal(refreshed, 1);
  } finally {
    await new Promise((r) => app.close(r));
  }
});
