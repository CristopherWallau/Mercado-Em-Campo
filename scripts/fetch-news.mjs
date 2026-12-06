/**
 * Busca manchetes recentes de cada clube e grava public/news-live.json.
 * Roda 1x por dia no GitHub Actions antes do build (ou à mão:
 * npm run news:fetch).
 *
 * Fonte principal: RSS público do ge (traz foto, link direto e resumo).
 * Reserva: RSS do Google Notícias, se o ge não trouxer nada para o clube.
 * Guarda título, veículo, data, foto, um resumo curto e o link: a matéria
 * continua na fonte. Se tudo falhar, o arquivo anterior é mantido.
 */
import { load } from "cheerio";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const OUT = "public/news-live.json";
const PER_CLUB = 8;
const clubs = {
  inter: {
    ge: "rs/futebol/times/internacional",
    google: '"Internacional" colorado futebol',
    match: /\binter\b|internacional|colorad/i,
  },
  gremio: {
    ge: "rs/futebol/times/gremio",
    google: '"Grêmio" tricolor futebol',
    match: /grêmio|gremio|tricolor gaúcho/i,
  },
  palmeiras: {
    ge: "futebol/times/palmeiras",
    google: '"Palmeiras" futebol',
    match: /palmeiras|verdão/i,
  },
  flamengo: {
    ge: "futebol/times/flamengo",
    google: '"Flamengo" futebol',
    match: /flamengo|mengão|rubro-negro carioca/i,
  },
};
const otherSports = /\/(basquete|volei|futsal|futebol-feminino|e-sports|esports)\//i;
const transfer =
  /contrat|reforç|negoci|transfer|assina|empréstimo|vend[ae]|proposta|renova|multa|sondad|interesse|saída|barca|deixa o|fora dos planos|acerta/i;
const UA = { "User-Agent": "mercado-em-campo-news/1.0" };

const officialPlayers = JSON.parse(
  await readFile("src/content/official-players.json", "utf8"),
);
const norm = (s) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const clean = (s) =>
  load(`<div>${s}</div>`)("div").text().replace(/\s+/g, " ").trim();
const short = (s, n = 180) =>
  s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, "")}…` : s;
const idOf = (clubId, key) =>
  `live-${clubId}-${createHash("sha1").update(key).digest("hex").slice(0, 16)}`;

async function xml(url) {
  const response = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error(`${response.status} ${url}`);
  return load(await response.text(), { xmlMode: true });
}
const child = ($, item, tag) =>
  $(item).children().toArray().find((e) => e.tagName === tag);

function finish(clubId, list) {
  const roster = officialPlayers.filter(
    (p) => p.clubId === clubId && p.name.length > 4,
  );
  const seen = new Set();
  return list
    .filter((a) => {
      const key = norm(a.title);
      if (!a.date || !/^https:\/\//.test(a.url) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => ({
      ...a,
      category: transfer.test(a.title) ? "Transferências" : "Futebol brasileiro",
      playerId:
        roster.find((p) => norm(`${a.title} ${a.summary}`).includes(norm(p.name)))
          ?.id ?? null,
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, PER_CLUB);
}

async function fromGe(clubId, { ge, match }) {
  const $ = await xml(`https://ge.globo.com/rss/ge/${ge}/`);
  return $("item")
    .toArray()
    .map((item) => {
      const title = clean($(item).find("title").text());
      const description = clean($(item).find("description").text());
      const url = $(item).find("link").text().trim();
      const date = new Date($(item).find("pubDate").text());
      const media = child($, item, "media:content")?.attribs?.url ?? null;
      return {
        id: idOf(clubId, url),
        clubId,
        date: Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10),
        title,
        summary: short(description) || "Abra a matéria completa no ge.",
        url,
        publisher: "ge",
        photo: media && /^https:\/\//.test(media) ? media : null,
      };
    })
    .filter((a) => !otherSports.test(a.url) && match.test(`${a.title} ${a.summary}`));
}

async function fromGoogle(clubId, { google }) {
  const $ = await xml(
    `https://news.google.com/rss/search?q=${encodeURIComponent(`${google} when:3d`)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`,
  );
  return $("item")
    .toArray()
    .map((item) => {
      const source = $(item).find("source").text().trim();
      let title = $(item).find("title").text().trim();
      if (source && title.endsWith(` - ${source}`))
        title = title.slice(0, -(source.length + 3));
      const date = new Date($(item).find("pubDate").text());
      return {
        id: idOf(clubId, $(item).find("guid").text() || title),
        clubId,
        date: Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10),
        title,
        summary: `Manchete publicada por ${source || "veículo esportivo"}. Abra a matéria completa na fonte.`,
        url: $(item).find("link").text().trim(),
        publisher: source || "Google Notícias",
        photo: null,
      };
    });
}

const articles = [];
for (const [clubId, config] of Object.entries(clubs)) {
  let list = [];
  try {
    list = finish(clubId, await fromGe(clubId, config));
  } catch (error) {
    console.warn(`ge indisponível para ${clubId}: ${error.message}`);
  }
  if (!list.length)
    try {
      list = finish(clubId, await fromGoogle(clubId, config));
    } catch (error) {
      console.warn(`Google Notícias indisponível para ${clubId}: ${error.message}`);
    }
  console.log(`${clubId}: ${list.length} manchetes (${list.filter((a) => a.photo).length} com foto)`);
  articles.push(...list);
}
if (!articles.length) {
  console.warn("Nenhuma notícia obtida; o arquivo anterior foi mantido.");
  process.exit(0);
}
await writeFile(
  OUT,
  JSON.stringify({ updatedAt: new Date().toISOString(), articles }, null, 1) + "\n",
);
console.log(`${articles.length} manchetes salvas em ${OUT}`);
