import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { readDelimited } from "../src/bulk-import.ts";
import { FREE_SOURCE, validateFree } from "../src/free-estimate.ts";
import { todayInBrazil, ageOn } from "../src/valuation.ts";

const root = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data";
const README =
  "https://raw.githubusercontent.com/dcaribou/transfermarkt-datasets/master/README.md";
const positions = {
  Goalkeeper: "GOL",
  "Centre-Back": "ZAG",
  "Left-Back": "LE",
  "Right-Back": "LD",
  "Defensive Midfield": "VOL",
  "Central Midfield": "MEI",
  "Attacking Midfield": "MEI",
  "Left Midfield": "PE",
  "Right Midfield": "PD",
  "Left Winger": "PE",
  "Right Winger": "PD",
  "Centre-Forward": "CA",
  "Second Striker": "CA",
};
// Exact upstream club names: no substring match (Santos Laguna and Atlético Madrid are excluded).
const brazilianBuyers = new Set([
  "Internacional",
  "Grêmio",
  "Palmeiras",
  "Flamengo",
  "Santos",
  "Fluminense",
  "São Paulo",
  "Cruzeiro",
  "Botafogo",
  "Vasco da Gama",
  "Corinthians",
  "Atlético-MG",
  "Athletico-PR",
  "Coritiba FC",
  "Fortaleza",
  "EC Bahia",
  "EC Vitória",
  "Sport Recife",
  "Juventude",
  "RB Bragantino",
  "Ceará SC",
  "Atlético-GO",
  "América-MG",
  "Goiás",
  "Cuiabá EC",
  "Chapecoense",
  "Avaí FC",
]);
export function records(csv) {
  const [headers, ...rows] = readDelimited(csv, {
    maxChars: 70_000_000,
    maxRows: 300_000,
  });
  return rows.map((cells) => {
    if (cells.length !== headers.length)
      throw Error("Estrutura CSV do fornecedor mudou.");
    return Object.fromEntries(headers.map((h, i) => [h, cells[i]]));
  });
}
export function buildFree(
  players,
  transfers,
  {
    through,
    retrievedAt = new Date().toISOString(),
    upstreamPaused = true,
  } = {},
) {
  const indexed = new Map(players.map((p) => [p.player_id, p]));
  const deals = [];
  const excluded = {
    otherMarket: 0,
    date: 0,
    unknownOrZeroFee: 0,
    metadata: 0,
    duplicate: 0,
  };
  const seen = new Set();
  for (const t of transfers) {
    if (!brazilianBuyers.has(t.to_club_name)) {
      excluded.otherMarket++;
      continue;
    }
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(t.transfer_date) ||
      t.transfer_date > through ||
      t.transfer_date < `${Number(through.slice(0, 4)) - 4}${through.slice(4)}`
    ) {
      excluded.date++;
      continue;
    }
    const fee = t.transfer_fee.trim() === "" ? null : Number(t.transfer_fee);
    if (fee === null || !Number.isFinite(fee) || fee <= 0 || fee > 1e9) {
      excluded.unknownOrZeroFee++;
      continue;
    }
    const p = indexed.get(t.player_id);
    const birthDate = p?.date_of_birth?.slice(0, 10);
    const position = positions[p?.sub_position];
    if (
      !p ||
      !birthDate ||
      !position ||
      ageOn(birthDate, t.transfer_date) < 15 ||
      ageOn(birthDate, t.transfer_date) > 45 ||
      !p.name ||
      !t.from_club_name
    ) {
      excluded.metadata++;
      continue;
    }
    const id = [
      t.player_id,
      t.transfer_date,
      t.from_club_id,
      t.to_club_id,
    ].join(":");
    if (seen.has(id)) {
      excluded.duplicate++;
      continue;
    }
    seen.add(id);
    deals.push({
      id,
      playerId: t.player_id,
      name: p.name,
      birthDate,
      position,
      date: t.transfer_date,
      buyer: t.to_club_name,
      seller: t.from_club_name,
      feeEur: fee,
      source: `https://www.transfermarkt.com/-/transfers/spieler/${t.player_id}`,
    });
  }
  const data = {
    version: 1,
    retrievedAt,
    through,
    source: FREE_SOURCE,
    license: "CC0-1.0",
    upstreamPaused,
    deals: deals.sort(
      (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
    ),
    excluded,
  };
  validateFree(data);
  if (!deals.length)
    throw Error(
      "Nenhuma operação válida recebida. A base anterior foi preservada.",
    );
  return data;
}
async function boundedFetch(url, fetchImpl, maxBytes) {
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(45000),
    redirect: "error",
  });
  if (!response.ok) throw Error(`Fonte gratuita: HTTP ${response.status}`);
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes)
      throw Error("Resposta do fornecedor maior que o limite.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
export async function downloadFree({
  fetchImpl = fetch,
  cacheDirectory = resolve(".data/free-source"),
  offline = false,
  now = new Date(),
} = {}) {
  await mkdir(cacheDirectory, { recursive: true });
  const text = offline
    ? await readFile(resolve(cacheDirectory, "README.md"), "utf8")
    : (await boundedFetch(README, fetchImpl, 300000)).toString("utf8");
  const match = text.match(
    /dataset is current to\s+(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})/i,
  );
  if (!match)
    throw Error(
      "Não foi possível confirmar a data de cobertura do fornecedor. A base anterior foi preservada.",
    );
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const through = `${match[3]}-${String(months.findIndex((m) => m.toLowerCase() === match[2].toLowerCase()) + 1).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  if (through > todayInBrazil(now))
    throw Error("A cobertura recebida tem data futura.");
  const tables = await Promise.all(
    ["players", "transfers"].map(async (table) => {
      const path = resolve(cacheDirectory, `${table}.csv`);
      const csv = offline
        ? await readFile(path, "utf8")
        : gunzipSync(
            await boundedFetch(
              `${root}/${table}.csv.gz`,
              fetchImpl,
              25_000_000,
            ),
            { maxOutputLength: 70_000_000 },
          ).toString("utf8");
      const parsed = records(csv);
      const required =
        table === "players"
          ? ["player_id", "name", "date_of_birth", "sub_position"]
          : [
              "player_id",
              "transfer_date",
              "from_club_id",
              "to_club_id",
              "to_club_name",
              "from_club_name",
              "transfer_fee",
            ];
      if (!parsed.length || required.some((k) => !Object.hasOwn(parsed[0], k)))
        throw Error("As colunas do fornecedor mudaram.");
      if (!offline) await writeFile(path, csv);
      return parsed;
    }),
  );
  if (!offline) await writeFile(resolve(cacheDirectory, "README.md"), text);
  return buildFree(tables[0], tables[1], {
    through,
    retrievedAt: now.toISOString(),
    upstreamPaused: /updates are paused/i.test(text),
  });
}
export async function saveFree(data, path) {
  validateFree(data);
  await mkdir(dirname(path), { recursive: true });
  const temporary = path + ".next";
  await writeFile(temporary, JSON.stringify(data) + "\n");
  await rename(temporary, path);
}
export const freeDigest = (data) =>
  createHash("sha256").update(JSON.stringify(data.deals)).digest("hex");
