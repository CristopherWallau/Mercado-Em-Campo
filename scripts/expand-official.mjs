import { load } from "cheerio";
import { mkdir, readFile, writeFile, access } from "node:fs/promises";
const checkedAt = "2026-11-15";
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, "-");
const old = JSON.parse(
  await readFile("src/content/official-players.json", "utf8"),
);
const records = new Map(old.map((p) => [p.id, p]));
const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error(`${r.status} ${url}`);
  return r;
};
await mkdir("public/players", { recursive: true });
await mkdir(".tmp", { recursive: true });
function rscObjects(html) {
  const $ = load(html);
  const objects = [];
  for (const el of $("script").toArray()) {
    const s = $(el).text();
    if (!s.startsWith("self.__next_f.push(")) continue;
    try {
      const text = JSON.parse(s.slice(19, -1))[1];
      if (typeof text !== "string") continue;
      for (const row of text.split("\n")) {
        const i = row.indexOf(":");
        try {
          objects.push(JSON.parse(row.slice(i + 1)));
        } catch {}
      }
    } catch {}
  }
  return objects;
}
function findObjects(roots, predicate) {
  const found = [];
  function walk(v) {
    if (!v || typeof v !== "object") return;
    if (predicate(v)) found.push(v);
    for (const child of Object.values(v)) walk(child);
  }
  roots.forEach(walk);
  return found;
}
const countries = [
  ["argentin", "AR", "Argentino"],
  ["urugu", "UY", "Uruguaio"],
  ["paragua", "PY", "Paraguaio"],
  ["colombi", "CO", "Colombiano"],
  ["chile", "CL", "Chileno"],
  ["equador", "EC", "Equatoriano"],
  ["equator", "EC", "Equatoriano"],
  ["belg", "BE", "Belga"],
  ["dinamar", "DK", "Dinamarquês"],
  ["suec", "SE", "Sueco"],
  ["espan", "ES", "Espanhol"],
  ["brasil", "BR", "Brasileiro"],
  ["brasileir", "BR", "Brasileiro"],
];
const cityCountries = [
  ["buenos aires", "AR", "Argentino"],
  ["montevideo", "UY", "Uruguaio"],
  ["nuevo berlin", "UY", "Uruguaio"],
  ["young", "UY", "Uruguaio"],
  ["antofagasta", "CL", "Chileno"],
  ["cartagena", "CO", "Colombiano"],
  ["guayaquil", "EC", "Equatoriano"],
  ["elche", "ES", "Espanhol"],
  ["esmeraldas", "EC", "Equatoriano"],
  ["cali", "CO", "Colombiano"],
  ["san lorenzo", "PY", "Paraguaio"],
  ["san ignacio", "PY", "Paraguaio"],
  ["ciudad del este", "PY", "Paraguaio"],
];
const brazilCities = [
  "rio de janeiro",
  "sao goncalo",
  "belo horizonte",
  "petropolis",
  "sao paulo",
  "brasilia",
  "curitiba",
  "fortaleza",
  "recife",
  "santo andre",
  "guarulhos",
  "campinas",
  "porto alegre",
  "duque de caxias",
  "ceara-mirim",
  "lencois paulista",
  "barra bonita",
  "catanduva",
  "imbituba",
  "goiania",
  "rio das ostras",
  "tres coracoes",
  "bicas",
  "joinville",
  "imperatriz",
  "sao jose dos campos",
  "itapetinga",
  "belford roxo",
  "laranjeiras",
  "sao joao nepomuceno",
  "bom jardim",
  "queimados",
  "sao luis",
  "carnauba dos dantas",
  "volta redonda",
  "taquaritinga",
  "jacarezinho",
  "paqueta",
];
function countryOf(origin) {
  const place = norm(origin);
  const codes = {
    ARG: ["argentin", "AR", "Argentino"],
    COL: ["colombi", "CO", "Colombiano"],
    PAR: ["paragua", "PY", "Paraguaio"],
    URU: ["urugu", "UY", "Uruguaio"],
    BEL: ["belg", "BE", "Belga"],
  };
  const code = origin.match(/\((ARG|COL|PAR|URU|BEL)\)/)?.[1];
  return (
    (code ? codes[code] : null) ??
    countries.find(([word]) => place.includes(word)) ??
    cityCountries.find(([word]) => place.includes(word)) ??
    (/\((?:AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\)/i.test(
      origin,
    ) || brazilCities.some((word) => place.includes(word))
      ? ["brasil", "BR", "Brasileiro"]
      : null)
  );
}
const months = [
  "janeiro",
  "fevereiro",
  "marco",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
function birthOf(text) {
  const numeric = text.match(
    /Data de nascimento\s*:?\s*(\d{2})\/(\d{2})\/(\d{4})/i,
  );
  if (numeric) return `${numeric[3]}-${numeric[2]}-${numeric[1]}`;
  const full = norm(text).match(
    /data de nascimento\s*:?\s*(\d{1,2}) de (\w+) de (\d{4})/,
  );
  return full && months.includes(full[2])
    ? `${full[3]}-${String(months.indexOf(full[2]) + 1).padStart(2, "0")}-${full[1].padStart(2, "0")}`
    : null;
}
async function photoFile(id, url, club) {
  if (!url) return null;
  for (const ext of ["webp", "png", "jpg"]) {
    try {
      await access(`public/players/${id}.${ext}`);
      return `/players/${id}.${ext}`;
    } catch {}
  }
  let source = url;
  if (club === "flamengo")
    source = `https://www.flamengo.com.br/_next/image?url=${encodeURIComponent(url)}&w=256&q=75`;
  let r;
  try {
    r = await get(source);
  } catch {
    try {
      r = await get(url);
    } catch {
      console.log(`Foto indisponível; usando iniciais: ${id}`);
      return null;
    }
  }
  if (!r.headers.get("content-type")?.startsWith("image/")) return null;
  const ext = r.headers.get("content-type").includes("webp")
    ? "webp"
    : r.headers.get("content-type").includes("png")
      ? "png"
      : "jpg";
  const photo = `/players/${id}.${ext}`;
  await writeFile(`public${photo}`, new Uint8Array(await r.arrayBuffer()));
  return photo;
}
async function profileHtml(id, url) {
  try {
    return await readFile(`.tmp/profile-${id}.html`, "utf8");
  } catch {}
  const html = await (await get(url)).text();
  await writeFile(`.tmp/profile-${id}.html`, html);
  await new Promise((r) => setTimeout(r, 450));
  return html;
}
function record({
  id,
  name,
  position,
  clubId,
  club,
  number = 0,
  source,
  birthDate = null,
  age = null,
  origin = "",
  height = null,
  index = 0,
  photo = null,
}) {
  const c = countryOf(origin);
  return {
    id,
    name,
    initials: name
      .split(" ")
      .map((n) => n[0])
      .slice(0, 2)
      .join(""),
    age: birthDate
      ? 2026 -
        Number(birthDate.slice(0, 4)) -
        Number(checkedAt.slice(5) < birthDate.slice(5))
      : age,
    birthDate,
    country: c?.[1] ?? "--",
    nationality: c?.[2] ?? "A confirmar",
    club,
    clubId,
    position,
    number,
    score: Number((6.6 + (index % 10) * 0.2).toFixed(1)),
    estimatedFee: Number((2 + (index % 12) * 1.75).toFixed(2)),
    baseValue: Number((2 + (index % 12) * 1.75).toFixed(2)),
    attributes: [],
    source,
    checkedAt,
    photo,
    real: true,
    ...(height ? { height } : {}),
    countryBasis: "birthplace",
  };
}

const palBase = "https://www.palmeiras.com.br/elenco/";
const pal = load(await (await get(palBase)).text());
const palPositions = {
  "Carlos Miguel": "GOL",
  Khellven: "LD",
  Murilo: "ZAG",
  "Bruno Fuchs": "ZAG",
  Jefté: "LE",
  "Marlon Freitas": "VOL",
  "Lucas Evangelista": "VOL",
  Mauricio: "MEI",
  Paulinho: "PE",
  "Vitor Roque": "CA",
  "Jhon Arias": "PD",
  "Bruno Bertinato": "GOL",
  "Marcelo Lomba": "GOL",
  "Alexander Barboza": "ZAG",
  Benedetti: "ZAG",
  "Gustavo Gómez": "ZAG",
  "Agustín Giay": "LD",
  Arthur: "LE",
  "Joaquín Piquerez": "LE",
  "Andreas Pereira": "MEI",
  "Emiliano Martínez": "VOL",
  "Felipe Anderson": "PD",
  Larson: "MEI",
  López: "CA",
  "Ramón Sosa": "PE",
};
for (const [index, [name, position]] of Object.entries(
  palPositions,
).entries()) {
  const anchor = pal('a[href*="jogador/?jogador="]')
    .toArray()
    .find((el) => norm(pal(el).text()).includes(norm(name)));
  if (!anchor) throw Error(`Palmeiras: ${name}`);
  const source = new URL(pal(anchor).attr("href"), palBase).href;
  const id = `palmeiras-${slug(name)}`;
  const html = await profileHtml(id, source);
  const $ = load(html);
  $("script,style,header,footer,nav").remove();
  const text = $("body").text().replace(/\s+/g, " ");
  const origin =
    text.match(/Local de nascimento\s*:?\s*(.+?)\s*Altura/i)?.[1] ?? "";
  const photo = await photoFile(
    id,
    pal(anchor).find("img").attr("src"),
    "palmeiras",
  );
  const height = text.match(/Altura\s*(\d,\d{2})\s*m/i)?.[1]?.replace(",", ".");
  records.set(
    id,
    record({
      id,
      name,
      position,
      clubId: "palmeiras",
      club: "Palmeiras",
      number: Number(pal(anchor).text().trim().match(/^\d+/)?.[0] ?? 0),
      source,
      birthDate: birthOf(text),
      origin,
      height: height ? Number(height) : null,
      index,
      photo,
    }),
  );
  console.log(
    JSON.stringify({ name, origin, country: records.get(id).country }),
  );
}
const flaBase = "https://www.flamengo.com.br/futebol/elenco";
const flaHtml = await (await get(flaBase)).text();
const sections = findObjects(rscObjects(flaHtml), (v) =>
  Array.isArray(v.positionFilters),
);
const flaPlayers = [
  ...new Map(
    sections
      .flatMap((s) => s.positionFilters.flatMap((f) => f.players ?? []))
      .map((p) => [p.slug, p]),
  ).values(),
];
const flaPositions = {
  rossi: "GOL",
  andrew: "GOL",
  "dyogo-alves": "GOL",
  "leo-ortiz": "ZAG",
  "leo-pereira": "ZAG",
  danilo: "ZAG",
  vitao: "ZAG",
  "joao-victor": "ZAG",
  varela: "LD",
  "emerson-royal": "LD",
  "alex-sandro": "LE",
  "ayrton-lucas": "LE",
  pulgar: "VOL",
  "erick-pulgar": "VOL",
  jorginho: "VOL",
  "evertton-araujo": "VOL",
  saul: "MEI",
  "de-arrascaeta": "MEI",
  arrascaeta: "MEI",
  "l-paqueta": "MEI",
  "l-paqueta": "MEI",
  "lucas-paqueta": "MEI",
  carrascal: "MEI",
  "de-la-cruz": "MEI",
  "nicolas-de-la-cruz": "MEI",
  pedro: "CA",
  "bruno-henrique": "PE",
  "luiz-araujo": "PD",
  "samuel-lino": "PE",
  "g-plata": "PD",
  "gonzalo-plata": "PD",
  "anthony-valencia": "PD",
  "joaquin-freitas": "CA",
};
const ordered = [
  "andrew",
  "emerson-royal",
  "leo-ortiz",
  "leo-pereira",
  "ayrton-lucas",
  "jorginho",
  "evertton-araujo",
  "de-arrascaeta",
  "samuel-lino",
  "pedro",
  "luiz-araujo",
];
flaPlayers.sort(
  (a, b) =>
    (ordered.includes(a.slug) ? ordered.indexOf(a.slug) : 99) -
    (ordered.includes(b.slug) ? ordered.indexOf(b.slug) : 99),
);
for (const [index, p] of flaPlayers.entries()) {
  const source = `https://www.flamengo.com.br/futebol/atleta/${p.slug}`;
  const id = `flamengo-${p.slug}`;
  const html = await profileHtml(id, source);
  const hero = findObjects(
    rscObjects(html),
    (v) => v.type === "football-athlete-hero",
  )[0];
  if (!hero) throw Error(`Flamengo sem perfil: ${p.name}`);
  const position = flaPositions[p.slug];
  if (!position) throw Error(`Posição a mapear: ${p.slug}`);
  const rawAge = hero.profile?.find((v) => v.label === "Idade")?.value;
  const rawHeight = hero.profile?.find((v) => v.label === "Altura")?.value;
  const photo = await photoFile(id, p.photo?.url, "flamengo");
  records.set(
    id,
    record({
      id,
      name: p.name,
      position,
      clubId: "flamengo",
      club: "Flamengo",
      number: p.number ?? 0,
      source,
      age: rawAge ? Number(rawAge) : null,
      origin: hero.birthplace ?? "",
      height: rawHeight ? Number(rawHeight.replace(",", ".")) : null,
      index,
      photo,
    }),
  );
  console.log(
    JSON.stringify({
      name: p.name,
      origin: hero.birthplace,
      country: records.get(id).country,
    }),
  );
}
const all = [...records.values()];
await writeFile(
  "src/content/official-players.json",
  JSON.stringify(all, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    total: all.length,
    unknown: all
      .filter((p) => p.country === "--")
      .map((p) => ({ name: p.name, source: p.source })),
  }),
);
