import { resolve } from "node:path";
import { downloadFree, saveFree } from "./free-source.mjs";
const data = await downloadFree({
  offline: process.argv.includes("--offline"),
});
await saveFree(data, resolve("src/content/free-transfers.json"));
console.log(
  `Base gratuita: ${data.deals.length} operações históricas; cobertura até ${data.through}; coletada em ${data.retrievedAt}. Sem cotações de mercado.`,
);
