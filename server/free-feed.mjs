import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import bundled from "../src/content/free-transfers.json" with { type: "json" };
import { validateFree } from "../src/free-estimate.ts";
import { downloadFree, saveFree } from "../scripts/free-source.mjs";

export function createFreeFeed({
  path = resolve(".data/free-transfers.json"),
  initial = bundled,
  download = downloadFree,
  now = () => new Date(),
} = {}) {
  validateFree(initial);
  let data = initial,
    pending = null,
    error = null,
    lastAttempt = Date.parse(initial.retrievedAt);
  const loaded = readFile(path, "utf8")
    .then((text) => {
      const cached = JSON.parse(text);
      validateFree(cached);
      if (
        cached.through >= data.through &&
        cached.retrievedAt > data.retrievedAt
      ) {
        data = cached;
        lastAttempt = Date.parse(cached.retrievedAt);
      }
    })
    .catch(() => {});
  const status = () => ({
    data,
    refreshing: !!pending,
    lastAttempt: new Date(lastAttempt).toISOString(),
    error,
  });
  function start() {
    if (pending) return pending;
    lastAttempt = now().getTime();
    error = null;
    pending = (async () => {
      try {
        const next = await download();
        validateFree(next);
        if (next.through < data.through)
          throw Error("Cobertura anterior à base salva.");
        await saveFree(next, path);
        data = next;
      } catch {
        error =
          "Não foi possível atualizar a fonte gratuita. A base salva foi preservada.";
      } finally {
        pending = null;
      }
      return status();
    })();
    return pending;
  }
  return {
    async get() {
      await loaded;
      if (now().getTime() - lastAttempt >= 86400000) start();
      return status();
    },
    async refresh() {
      await loaded;
      if (pending) return pending;
      if (now().getTime() - lastAttempt < 30000) return status();
      return start();
    },
  };
}
