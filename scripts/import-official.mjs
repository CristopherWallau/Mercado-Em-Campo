import { load } from "cheerio";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const checkedAt = "2026-11-15";
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const selections = {
  inter: [
    ["Anthoni", "GOL"],
    ["Bruno Gomes", "LD"],
    ["Juninho", "ZAG"],
    ["Gabriel Mercado", "ZAG"],
    ["Bernabei", "LE"],
    ["Ronaldo", "VOL"],
    ["Bruno Henrique", "VOL"],
    ["Alan Patrick", "MEI"],
    ["Johan Carbonero", "PE"],
    ["Alerrandro", "CA"],
    ["Vitinho", "PD"],
    ["Sergio Rochet", "GOL"],
    ["Félix Torres", "ZAG"],
    ["Matheus Bahia", "LE"],
    ["Braian Aguirre", "LD"],
    ["Calebe", "MEI"],
    ["Kayky", "PD"],
    ["Niclas Eliasson", "PD"],
    ["Sanabria", "CA"],
  ],
  gremio: [
    ["Weverton", "GOL"],
    ["João Pedro", "LD"],
    ["Gustavo Martins", "ZAG"],
    ["Wagner Leonardo", "ZAG"],
    ["Marlon", "LE"],
    ["Dodi", "VOL"],
    ["Villasanti", "VOL"],
    ["Monsalve", "MEI"],
    ["Amuzu", "PE"],
    ["Carlos Vinícius", "CA"],
    ["Tetê", "PD"],
    ["Gabriel Grando", "GOL"],
    ["Kannemann", "ZAG"],
    ["Marcos Rocha", "LD"],
    ["Willian", "MEI"],
    ["Braithwaite", "CA"],
    ["Enamorado", "PD"],
  ],
};
const countries = [
  ["brasil", "BR", "Brasileiro"],
  ["brasileir", "BR", "Brasileiro"],
  ["argentin", "AR", "Argentino"],
  ["colombi", "CO", "Colombiano"],
  ["urugu", "UY", "Uruguaio"],
  ["equador", "EC", "Equatoriano"],
  ["equator", "EC", "Equatoriano"],
  ["paragua", "PY", "Paraguaio"],
  ["suec", "SE", "Sueco"],
  ["suecia", "SE", "Sueco"],
  ["dinamar", "DK", "Dinamarquês"],
  ["dinamarqu", "DK", "Dinamarquês"],
  ["belg", "BE", "Belga"],
  ["chile", "CL", "Chileno"],
];
await mkdir("public/players", { recursive: true });
await mkdir("src/content", { recursive: true });
const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Error(`${r.status} ${url}`);
  return r;
};
const previous = JSON.parse(
  await readFile("src/content/official-players.json", "utf8"),
);
const result = previous.filter((p) => !["inter", "gremio"].includes(p.clubId));
for (const [clubId, entries] of Object.entries(selections)) {
  const base =
    clubId === "inter"
      ? "https://www.internacional.com.br/equipes/masculino"
      : "https://gremio.net/futebol/";
  const roster = load(await (await get(base)).text());
  for (let i = 0; i < entries.length; i++) {
    const [name, position] = entries[i];
    const anchor = roster("a")
      .toArray()
      .find(
        (el) =>
          norm(roster(el).text())
            .replace(/\s/g, "")
            .includes(norm(name).replace(/\s/g, "")) &&
          /masculino\/|perfil\//.test(roster(el).attr("href") ?? ""),
      );
    if (!anchor) throw Error(`Perfil não encontrado: ${name}`);
    const source = new URL(roster(anchor).attr("href"), base).href;
    const $ = load(await (await get(source)).text());
    $("script,style,nav,footer,header").remove();
    const text = $("body").text().replace(/\s+/g, " ").trim();
    const born = text.match(/Data de Nascimento\s*(\d{2})\/(\d{2})\/(\d{4})/i);
    const origin =
      text
        .match(
          /(?:Local de Nascimento|NACIONALIDADE)\s*([^]*?)(?:Altura|Onde jogou|Acompanhe|Número|Naturalidade|NOME COMPLETO)/i,
        )?.[1]
        ?.trim() ?? "";
    const country = countries.find(([match]) => norm(origin).includes(match));
    const id = `${clubId}-${norm(name).replace(/[^a-z0-9]+/g, "-")}`;
    const image = $("img")
      .toArray()
      .find((el) => norm($(el).attr("alt") ?? "") === norm(name));
    let photo = null;
    if (image) {
      let src = $(image).attr("src");
      if (src) {
        const imageUrl = new URL(src, source).href;
        const response = await get(imageUrl);
        const ext = response.headers.get("content-type")?.includes("png")
          ? "png"
          : response.headers.get("content-type")?.includes("webp")
            ? "webp"
            : "jpg";
        photo = `/players/${id}.${ext}`;
        await writeFile(
          `public${photo}`,
          new Uint8Array(await response.arrayBuffer()),
        );
      }
    }
    const birthDate = born ? `${born[3]}-${born[2]}-${born[1]}` : null;
    const age = birthDate
      ? Number(checkedAt.slice(0, 4)) -
        Number(birthDate.slice(0, 4)) -
        Number(checkedAt.slice(5) < birthDate.slice(5))
      : null;
    const number = Number(roster(anchor).text().trim().match(/^\d+/)?.[0] ?? 0);
    result.push({
      id,
      name,
      initials: name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join(""),
      age,
      birthDate,
      country: country?.[1] ?? "--",
      nationality: country?.[2] ?? "A confirmar",
      club: clubId === "inter" ? "Internacional" : "Grêmio",
      clubId,
      position,
      number,
      score: Number((7 + (i % 7) * 0.2).toFixed(1)),
      estimatedFee: Number((3 + (i % 8) * 1.5).toFixed(1)),
      baseValue: Number((3 + (i % 8) * 1.5).toFixed(1)),
      attributes: [],
      source,
      checkedAt,
      photo,
      real: true,
    });
    console.log(
      JSON.stringify({
        name,
        position,
        birthDate,
        country: country?.[1] ?? "--",
        photo: !!photo,
        source,
      }),
    );
  }
}
await writeFile(
  "src/content/official-players.json",
  JSON.stringify(result, null, 2) + "\n",
);
