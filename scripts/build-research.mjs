import { writeFile, readFile } from "node:fs/promises";
import { dataset } from "./research-seed.mjs";
const { validateResearch } = await import("../src/valuation.ts");
validateResearch(dataset);
if (process.argv.includes("--check")) {
  const saved = JSON.parse(
    await readFile("src/content/transfer-research.json", "utf8"),
  );
  validateResearch(saved);
  if (JSON.stringify(saved) !== JSON.stringify(dataset))
    throw Error(
      "Snapshot diverge da curadoria. Execute npm run data:research.",
    );
} else
  await writeFile(
    "src/content/transfer-research.json",
    JSON.stringify(dataset, null, 2) + "\n",
  );
console.log(
  `Base curada: ${dataset.deals.length} negociações; consulta em ${dataset.checkedAt}. Não executa scraping ou cria dados ausentes.`,
);
